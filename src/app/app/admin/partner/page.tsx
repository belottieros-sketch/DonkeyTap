import Link from "next/link";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";

import { LoadingBlock } from "../../loading-block";
import { adminSetPartner } from "../admin-actions";
import { AdminNav } from "../admin-nav";
import { adminSetPartnerPercent } from "../territory-actions";

/* Admin (T6): nomina segnalatori e agenti, elenco e attribuzioni (CSV). */

type Partner = {
  id: string;
  email: string;
  kind: string;
  code: string;
  active: boolean;
  clients: number;
  referral_percent: number | null;
  kind_percent: number;
};
type Referral = { organization: string; partner_code: string; partner_email: string; partner_kind: string; source: string; created_at: string };

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <AdminPartners />
    </Suspense>
  );
}

async function AdminPartners() {
  const { supabase } = await requireAdmin("/app/admin/partner");
  const [{ t, locale }, { data: partners }, { data: referrals }] = await Promise.all([
    editorTranslator(),
    supabase.rpc("admin_list_partners"),
    supabase.rpc("admin_list_referrals", { p_limit: 50 }),
  ]);
  const list = (partners ?? []) as Partner[];
  const refs = (referrals ?? []) as Referral[];
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
  const kind = (k: string) => t(k === "agent" ? "editor.partner.kind.agent" : "editor.partner.kind.referrer");

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin/partner" />
      <section className="ed-card">
        <ActionForm action={adminSetPartner} submitLabel={t("editor.adm.partners.save")} pendingLabel={t("editor.saving")} testId="admin-partner-form">
          <label className="ed-field">
            {t("editor.adm.partners.email")}
            <input className="ed-input" type="email" name="email" required autoComplete="off" data-testid="admin-partner-email" />
          </label>
          <label className="ed-field">
            {t("editor.adm.partners.kind")}
            <select className="ed-input" name="kind" defaultValue="agent" data-testid="admin-partner-kind">
              <option value="agent">{kind("agent")}</option>
              <option value="referrer">{kind("referrer")}</option>
            </select>
          </label>
          <label className="ed-check">
            <input type="checkbox" name="active" defaultChecked />
            {t("editor.adm.partners.active")}
          </label>
        </ActionForm>
      </section>
      <section className="ed-card">
        <h2 className="font-semibold">{t("editor.adm.partners.list")}</h2>
        {list.length === 0 ? <p className="text-muted">{t("editor.adm.partners.empty")}</p> : null}
        <ul className="divide-y divide-line" data-testid="admin-partners">
          {list.map((p) => (
            <li key={p.id} className="flex flex-col py-2 text-sm">
              <span className="font-mono text-base">{p.code}</span>
              <span className="break-all">{p.email}</span>
              <span className="text-muted">
                {kind(p.kind)} · {t("editor.adm.partners.clients", { count: p.clients })}
                {p.active ? "" : ` · ${t("editor.adm.partners.inactive")}`}
              </span>
              <details className="mt-1" data-testid={`partner-percent-${p.code}`}>
                <summary className="min-h-11 cursor-pointer content-center font-semibold">
                  {t("editor.adm.agree.summary", { percent: Number(p.referral_percent ?? p.kind_percent) })}
                  {p.referral_percent === null ? ` · ${t("editor.adm.agree.proposed")}` : ""}
                </summary>
                <ActionForm action={adminSetPartnerPercent.bind(null, p.id)} submitLabel={t("editor.save")} pendingLabel={t("editor.saving")} variant="soft">
                  <label className="ed-field">
                    {t("editor.adm.agree.partnerPercent")}
                    <input
                      name="percent"
                      inputMode="decimal"
                      className="ed-input"
                      defaultValue={String(Number(p.referral_percent ?? p.kind_percent))}
                    />
                  </label>
                  <p className="ed-hint">{t("editor.adm.agree.partnerHint", { percent: Number(p.kind_percent) })}</p>
                </ActionForm>
              </details>
            </li>
          ))}
        </ul>
      </section>
      <section className="ed-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{t("editor.adm.partners.referrals")}</h2>
          <Link href="/app/admin/partner/csv" className="ed-button" data-variant="soft" prefetch={false} data-testid="admin-referrals-csv">
            {t("editor.adm.partners.csv")}
          </Link>
        </div>
        <ul className="divide-y divide-line" data-testid="admin-referrals">
          {refs.map((r, i) => (
            <li key={i} className="flex flex-col py-2 text-sm">
              <span className="font-medium break-words">{r.organization}</span>
              <span className="text-muted break-all">
                {r.partner_code} · {r.partner_email} · {t(`editor.partner.source.${r.source === "gift" ? "gift" : r.source === "link" ? "link" : "code"}`)} ·{" "}
                {date.format(new Date(r.created_at))}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
