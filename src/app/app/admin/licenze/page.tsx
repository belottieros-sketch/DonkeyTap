import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";
import { BUSINESS_TYPES } from "@/lib/site/licence";

import { LoadingBlock } from "../../loading-block";
import { adminReviewLicence, adminSaveLicenceTotal } from "../admin-actions";
import { AdminNav } from "../admin-nav";

/* Admin: richieste di licenza gratuita dal sito (decisioni di Eros del 2026-12-24). */

type Request = {
  id: string;
  created_at: string;
  company_name: string;
  address: string;
  country: string;
  vat_number: string;
  business_type: string;
  pages: number;
  contact_name: string;
  email: string;
  phone: string | null;
  message: string | null;
  language: string;
  status: "new" | "approved" | "rejected";
  invite_code: string | null;
};

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <AdminLicences />
    </Suspense>
  );
}

async function AdminLicences() {
  const { supabase } = await requireAdmin("/app/admin/licenze");
  const [{ t, locale }, { data }, { data: counter }] = await Promise.all([
    editorTranslator(),
    supabase.rpc("admin_list_license_requests"),
    supabase.rpc("get_free_licences"),
  ]);
  const requests = (data ?? []) as Request[];
  const total = (counter as { total?: number } | null)?.total ?? 1000;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  const type = (key: string) => t(`site.licence.types.${BUSINESS_TYPES.find((b) => b === key) ?? "other"}`);

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin/licenze" />
      <section className="ed-card flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("editor.adm.licences.title")}</h2>
        <p className="text-sm text-muted">{t("editor.adm.licences.intro")}</p>
        <ActionForm action={adminSaveLicenceTotal} submitLabel={t("editor.save")} pendingLabel={t("editor.saving")} testId="licence-total-form">
          <label className="ed-field">
            {t("editor.adm.licences.total")}
            <input name="total" type="number" min={0} max={1000000} defaultValue={total} className="ed-input" />
            <span className="ed-hint">{t("editor.adm.licences.totalHint")}</span>
          </label>
        </ActionForm>
      </section>
      {requests.length === 0 ? <p className="text-muted">{t("editor.adm.licences.empty")}</p> : null}
      <ul className="flex flex-col gap-3" data-testid="admin-licences">
        {requests.map((r) => (
          <li key={r.id} className="ed-card flex flex-col gap-2" data-testid="admin-licence" data-status={r.status}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold break-words">{r.company_name}</p>
              <span className="ed-badge">{t(`editor.adm.licences.${r.status}`)}</span>
            </div>
            <p className="text-sm text-muted">
              {date.format(new Date(r.created_at))} · {r.language.toUpperCase()}
            </p>
            <dl className="grid gap-1 text-sm break-words">
              <div>
                <dt className="inline font-semibold">{t("site.licence.fields.address")}: </dt>
                <dd className="inline">
                  {r.address} ({r.country})
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold">{t("site.licence.fields.vat")}: </dt>
                <dd className="inline">{r.vat_number}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">{t("site.licence.fields.business")}: </dt>
                <dd className="inline">{type(r.business_type)}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">{t("site.licence.fields.pages")}: </dt>
                <dd className="inline">{r.pages}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">{t("site.licence.fields.contact")}: </dt>
                <dd className="inline">
                  {r.contact_name} ·{" "}
                  <a href={`mailto:${r.email}`} className="underline">
                    {r.email}
                  </a>
                  {r.phone ? ` · ${r.phone}` : null}
                </dd>
              </div>
            </dl>
            {r.message ? <p className="whitespace-pre-line break-words">{r.message}</p> : null}
            {r.invite_code ? (
              <p className="font-mono text-sm select-all" data-testid="admin-licence-code">
                {t("editor.adm.licences.code", { code: r.invite_code })}
              </p>
            ) : null}
            {r.status === "new" ? (
              <div className="flex flex-col gap-2">
                <ActionForm
                  action={adminReviewLicence.bind(null, r.id, true)}
                  submitLabel={t("editor.adm.licences.approve")}
                  pendingLabel={t("editor.saving")}
                  testId="admin-licence-approve"
                >
                  <label className="ed-field">
                    {t("editor.adm.licences.pages")}
                    <input name="pages" type="number" min={1} max={1000} defaultValue={r.pages} className="ed-input" />
                  </label>
                </ActionForm>
                <ActionForm
                  action={adminReviewLicence.bind(null, r.id, false)}
                  submitLabel={t("editor.adm.licences.reject")}
                  pendingLabel={t("editor.saving")}
                  variant="danger"
                  testId="admin-licence-reject"
                />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
