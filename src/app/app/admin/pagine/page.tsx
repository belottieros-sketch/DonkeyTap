import Link from "next/link";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator, textIn } from "@/lib/editor/context";

import { LoadingBlock } from "../../loading-block";
import { adminSaveProfile, adminSetModule, adminSetProfileLimit } from "../admin-actions";
import { AdminNav } from "../admin-nav";
import { screenPath } from "@/lib/paths";

/* Admin (T6): cerca le pagine, verifica, fondatore, sospensione e moduli. */

type Row = {
  id: string;
  slug: string;
  name: Record<string, string>;
  status: string;
  verified: boolean;
  founder: boolean;
  organization: string;
  organization_id: string;
  signup_source: "invite" | "partner" | "gift" | "open";
  profile_limit: number | null;
  default_language: string;
  modules: string[];
};

export default function Page({ searchParams }: PageProps<"/app/admin/pagine">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <AdminPages searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminPages({ searchParams }: Pick<PageProps<"/app/admin/pagine">, "searchParams">) {
  const query = await searchParams;
  const q = String(Array.isArray(query.q) ? query.q[0] : (query.q ?? "")).slice(0, 80);
  // Registrazioni libere non ancora verificate: restano fuori da Google.
  const toVerify = query.verifica === "1";
  const { supabase } = await requireAdmin("/app/admin/pagine");
  const [{ t, locale }, { data }, { data: modules }] = await Promise.all([
    editorTranslator(),
    supabase.rpc("admin_search_profiles", { p_query: q, p_limit: 50, p_unverified_open: toVerify }),
    supabase.from("modules").select("key, names").order("position"),
  ]);
  const rows = (data ?? []) as Row[];

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin/pagine" />
      <form className="flex gap-2" role="search">
        <input
          className="ed-input flex-1"
          name="q"
          defaultValue={q}
          aria-label={t("editor.adm.pages.search")}
          placeholder={t("editor.adm.pages.search")}
          data-testid="admin-search"
        />
        {toVerify ? <input type="hidden" name="verifica" value="1" /> : null}
        <button type="submit" className="ed-button">
          {t("editor.adm.pages.searchGo")}
        </button>
      </form>
      <Link
        href={toVerify ? "/app/admin/pagine" : "/app/admin/pagine?verifica=1"}
        className="ed-button self-start"
        data-variant={toVerify ? undefined : "soft"}
        aria-pressed={toVerify}
        data-testid="admin-to-verify"
      >
        {t("editor.adm.pages.toVerify")}
      </Link>
      {rows.length === 0 ? <p className="text-muted">{t("editor.adm.pages.empty")}</p> : null}
      <ul className="flex flex-col gap-3" data-testid="admin-pages">
        {rows.map((row) => (
          <li key={row.id} className="ed-card" data-slug={row.slug}>
            <div className="flex flex-col">
              <span className="font-semibold break-words">{textIn(row.name, row.default_language)}</span>
              <span className="text-sm text-muted break-all">
                {row.organization} · /{row.slug} · {t(row.status === "published" ? "editor.statusPublished" : row.status === "suspended" ? "editor.statusSuspended" : "editor.statusDraft")}
              </span>
              {row.signup_source === "open" ? (
                <span className="text-sm font-semibold" data-testid="admin-open-badge">
                  {t(row.verified ? "editor.adm.pages.openVerified" : "editor.adm.pages.openNoindex")}
                </span>
              ) : null}
              <Link href={screenPath(row.slug)} target="_blank" className="text-sm underline">
                {t("editor.adm.pages.open")}
              </Link>
            </div>
            <ActionForm
              action={adminSaveProfile.bind(null, row.id, row.slug)}
              submitLabel={t("editor.adm.pages.save")}
              pendingLabel={t("editor.saving")}
              variant="soft"
              testId="admin-profile-form"
            >
              <input type="hidden" name="previous" value={row.status} />
              <label className="ed-check">
                <input type="checkbox" name="verified" defaultChecked={row.verified} />
                {t("editor.adm.pages.verified")}
              </label>
              <label className="ed-check">
                <input type="checkbox" name="founder" defaultChecked={row.founder} />
                {t("editor.adm.pages.founder")}
              </label>
              <label className="ed-check">
                <input type="checkbox" name="suspended" defaultChecked={row.status === "suspended"} />
                {t("editor.adm.pages.suspended")}
              </label>
            </ActionForm>
            <ActionForm
              action={adminSetProfileLimit.bind(null, row.organization_id)}
              submitLabel={t("editor.adm.pages.save")}
              pendingLabel={t("editor.saving")}
              variant="soft"
              testId="admin-limit-form"
            >
              <label className="ed-field text-sm">
                {t("editor.adm.pages.limit")}
                <input
                  type="number"
                  name="limit"
                  min={0}
                  max={1000}
                  inputMode="numeric"
                  className="ed-input"
                  defaultValue={row.profile_limit ?? ""}
                  placeholder={t("editor.adm.pages.noLimit")}
                />
              </label>
            </ActionForm>
            <details>
              <summary className="min-h-11 cursor-pointer content-center font-semibold">
                {t("editor.adm.pages.modules")} ({row.modules.length})
              </summary>
              <ul className="flex flex-col gap-2">
                {(modules ?? []).map((module) => {
                  const on = row.modules.includes(module.key);
                  return (
                    <li key={module.key}>
                      <ActionForm
                        action={adminSetModule.bind(null, row.id, row.slug)}
                        submitLabel={`${textIn(module.names as Record<string, string>, locale)}: ${on ? "✓ → ✗" : "✗ → ✓"}`}
                        pendingLabel={t("editor.saving")}
                        variant="soft"
                        className="flex flex-col gap-2"
                      >
                        <input type="hidden" name="module" value={module.key} />
                        <input type="hidden" name="on" value={on ? "0" : "1"} />
                        {!on ? (
                          <label className="ed-field text-sm">
                            {t("editor.adm.pages.until")}
                            <input type="date" name="until" className="ed-input" />
                          </label>
                        ) : null}
                      </ActionForm>
                    </li>
                  );
                })}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
