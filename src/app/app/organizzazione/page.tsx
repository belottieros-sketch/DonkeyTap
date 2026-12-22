import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { editorTranslator, getMemberships, requireUser } from "@/lib/editor/context";
import { LOCALES, LOCALE_NAMES } from "@/lib/i18n/config";

import { inviteMember, removeMember, saveOrganization, setUiLanguage, withdrawInvitation } from "../actions";
import { LoadingBlock } from "../loading-block";
import { deleteOrganization } from "../partner-actions";
import { InviteForm } from "./invite-form";

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Organizations />
    </Suspense>
  );
}

async function Organizations() {
  const { supabase, user } = await requireUser("/app/organizzazione");
  const [memberships, { t, locale }] = await Promise.all([getMemberships(supabase, user.id), editorTranslator()]);
  if (memberships.length === 0) redirect("/app/benvenuto");

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.organization")}</h1>

      <section className="ed-card">
        <form action={setUiLanguage} className="flex flex-col gap-2">
          <label className="ed-field">
            {t("editor.org.uiLanguage")}
            <select className="ed-input" name="locale" defaultValue={locale}>
              {LOCALES.map((l) => (
                <option key={l} value={l}>
                  {LOCALE_NAMES[l]}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="ed-button" data-variant="soft">
            {t("editor.save")}
          </button>
        </form>
      </section>

      {await Promise.all(
        memberships.map(async (m) => {
          const owner = m.role === "owner";
          const [{ data: members }, { data: invitations }] = await Promise.all([
            supabase.rpc("org_members", { p_org: m.organizationId }),
            owner
              ? supabase
                  .from("organization_invitations")
                  .select("id, email, expires_at")
                  .eq("organization_id", m.organizationId)
                  .is("accepted_at", null)
                  .gt("expires_at", new Date().toISOString())
                  .order("created_at")
              : Promise.resolve({ data: [] as { id: string; email: string; expires_at: string }[] }),
          ]);
          const org = m.organization;
          return (
            <section key={m.organizationId} className="flex flex-col gap-3" aria-label={org.name}>
              <div className="ed-card">
                {owner ? (
                  <ActionForm action={saveOrganization.bind(null, org.id)} submitLabel={t("editor.save")} pendingLabel={t("editor.saving")} testId="org-form">
                    <label className="ed-field">
                      {t("editor.org.name")}
                      <input className="ed-input" name="name" required maxLength={120} defaultValue={org.name} />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="ed-field">
                        {t("editor.org.country")}
                        <input className="ed-input uppercase" name="country" required pattern="[A-Za-z]{2}" maxLength={2} defaultValue={org.country} />
                      </label>
                      <label className="ed-field">
                        {t("editor.org.currency")}
                        <input className="ed-input uppercase" name="currency" required pattern="[A-Za-z]{3}" maxLength={3} defaultValue={org.currency} />
                      </label>
                    </div>
                    <label className="ed-field">
                      {t("editor.org.timezone")}
                      <input className="ed-input" name="timezone" required defaultValue={org.timezone} autoCapitalize="none" />
                    </label>
                  </ActionForm>
                ) : (
                  <>
                    <h2 className="text-lg font-semibold">{org.name}</h2>
                    <p className="ed-hint">{t("editor.org.onlyOwner")}</p>
                  </>
                )}
              </div>

              <div className="ed-card">
                <h2 className="font-semibold">{t("editor.org.members")}</h2>
                <ul className="divide-y divide-line" data-testid="member-list">
                  {((members ?? []) as { user_id: string; email: string; role: string }[]).map((member) => (
                    <li key={member.user_id} className="flex items-center justify-between gap-2 py-2">
                      <span className="min-w-0">
                        <span className="block truncate">
                          {member.email}
                          {member.user_id === user.id ? ` (${t("editor.org.you")})` : ""}
                        </span>
                        <span className="text-xs text-muted">
                          {member.role === "owner" ? t("editor.roleOwner") : t("editor.roleEditor")}
                        </span>
                      </span>
                      {owner && member.role !== "owner" ? (
                        <form action={removeMember.bind(null, org.id, member.user_id)}>
                          <button type="submit" className="min-h-11 px-2 text-sm font-semibold text-error">
                            {t("editor.org.remove")}
                          </button>
                        </form>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>

              {owner ? (
                <div className="ed-card">
                  <h2 className="font-semibold">{t("editor.org.inviteTitle")}</h2>
                  <p className="ed-hint">{t("editor.org.inviteHint")}</p>
                  <InviteForm
                    action={inviteMember.bind(null, org.id)}
                    labels={{
                      email: t("editor.org.inviteEmail"),
                      create: t("editor.org.inviteCreate"),
                      pending: t("editor.saving"),
                      linkText: t.raw("editor.org.inviteLink") as string,
                      copy: t("editor.org.copy"),
                      copied: t("editor.org.copied"),
                    }}
                  />
                  {invitations && invitations.length > 0 ? (
                    <>
                      <h3 className="mt-2 text-sm font-semibold">{t("editor.org.pending")}</h3>
                      <ul className="divide-y divide-line">
                        {invitations.map((inv) => (
                          <li key={inv.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                            <span className="min-w-0">
                              <span className="block truncate">{inv.email}</span>
                              <span className="text-xs text-muted">
                                {t("editor.org.expires", { date: new Date(inv.expires_at).toLocaleDateString(locale) })}
                              </span>
                            </span>
                            <form action={withdrawInvitation.bind(null, org.id, inv.id)}>
                              <button type="submit" className="min-h-11 px-2 font-semibold text-error">
                                {t("editor.org.withdraw")}
                              </button>
                            </form>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                </div>
              ) : null}

              {owner ? (
                <details className="ed-card" data-testid="org-delete">
                  <summary className="min-h-11 cursor-pointer content-center font-semibold text-error">{t("editor.org.deleteTitle")}</summary>
                  <p className="ed-hint">{t("editor.org.deleteHint")}</p>
                  <ActionForm
                    action={deleteOrganization.bind(null, org.id)}
                    submitLabel={t("editor.org.deleteTitle")}
                    pendingLabel={t("editor.saving")}
                    variant="danger"
                  >
                    <label className="ed-check">
                      <input type="checkbox" name="confirm" data-testid="org-delete-confirm" />
                      {t("editor.org.deleteConfirm", { name: org.name })}
                    </label>
                  </ActionForm>
                </details>
              ) : null}
            </section>
          );
        }),
      )}
    </div>
  );
}
