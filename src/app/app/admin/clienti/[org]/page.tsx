import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { INVOICE_COLUMNS, money, type Invoice } from "@/lib/billing";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator, textIn } from "@/lib/editor/context";
import type { LeafKeys, Messages, Translator } from "@/lib/i18n/translator";

import { LoadingBlock } from "../../../loading-block";
import { AdminNav } from "../../admin-nav";
import { adminSetProfileTerritory, adminSetReferralPercent } from "../../territory-actions";
import { TerritorySelect } from "@/components/editor/territory-select";
import { TERRITORY_COLUMNS, territoryPath, type Territory } from "@/lib/territories";
import { adminEndSubscription, adminIssueInvoice, adminSaveBilling, adminSaveSubscription } from "../../billing-actions";
import { day } from "../../dash-parts";
import { InvoiceList } from "../../invoice-list";

/*
 * Scheda del cliente (docs/PIANO-PANORAMICA.md): persone e pagine, abbonamento
 * segnato a mano, dati di fatturazione, fatture e nuova fattura.
 */

type Customer = {
  id: string;
  name: string;
  country: string;
  currency: string;
  created_at: string;
  signup_source: string;
  profile_limit: number | null;
  members: { email: string; role: "owner" | "editor" }[];
  pages: { id: string; slug: string; name: Record<string, string>; status: string; territory_id: string | null }[];
};
type Subscription = {
  id: string;
  plan_key: string;
  period: "monthly" | "yearly";
  amount_cents: number;
  currency: string;
  starts_on: string;
  renews_on: string | null;
  ends_on: string | null;
  status: "active" | "ended";
  note: string;
};
type Billing = { legal_name: string; tax_id: string; address: string; postal_code: string; city: string; country: string; email: string };
type Issuer = { default_tax_name: string; default_tax_rate: number; default_currency: string };

type CustomerReferral = {
  partner_code: string | null;
  partner_email: string | null;
  kind_percent: number;
  partner_percent: number | null;
  percent: number | null;
  effective: number;
};

const LINES = 4;
const SIGNUPS = ["invite", "partner", "gift", "open"] as const;

export default function Page({ params }: PageProps<"/app/admin/clienti/[org]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <CustomerPage params={params} />
    </Suspense>
  );
}

function SubscriptionForm({ t, orgId, sub, plans, currency }: { t: Translator; orgId: string; sub: Subscription | null; plans: string[]; currency: string }) {
  const k = (key: LeafKeys<Messages["editor"]["adm"]["cust"]["sub"]>) => t(`editor.adm.cust.sub.${key}`);
  return (
    <ActionForm action={adminSaveSubscription.bind(null, orgId, sub?.id ?? null)} submitLabel={k("save")} pendingLabel={t("editor.saving")} testId="subscription-form">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="ed-field">
          {k("plan")}
          <select name="plan" className="ed-input" defaultValue={sub?.plan_key ?? plans.find((p) => p === "pro") ?? plans[0]}>
            {plans.map((p) => (
              <option key={p} value={p}>
                {p.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        <label className="ed-field">
          {k("period")}
          <select name="period" className="ed-input" defaultValue={sub?.period ?? "yearly"}>
            <option value="yearly">{k("yearly")}</option>
            <option value="monthly">{k("monthly")}</option>
          </select>
        </label>
        <label className="ed-field">
          {k("amount")}
          <input name="amount" inputMode="decimal" required className="ed-input" defaultValue={sub ? (sub.amount_cents / 100).toFixed(2) : ""} data-testid="sub-amount" />
        </label>
        <label className="ed-field">
          {k("currency")}
          <input name="currency" required maxLength={3} className="ed-input uppercase" defaultValue={sub?.currency ?? currency} />
        </label>
        <label className="ed-field">
          {k("starts")}
          <input type="date" name="starts" className="ed-input" defaultValue={sub?.starts_on ?? new Date().toISOString().slice(0, 10)} />
        </label>
        <label className="ed-field">
          {k("renews")}
          <input type="date" name="renews" className="ed-input" defaultValue={sub?.renews_on ?? ""} />
        </label>
        <label className="ed-field">
          {k("ends")}
          <input type="date" name="ends" className="ed-input" defaultValue={sub?.ends_on ?? ""} />
        </label>
        <label className="ed-field">
          {k("note")}
          <input name="note" maxLength={500} className="ed-input" defaultValue={sub?.note ?? ""} />
        </label>
      </div>
    </ActionForm>
  );
}

async function CustomerPage({ params }: Pick<PageProps<"/app/admin/clienti/[org]">, "params">) {
  const { org } = await params;
  if (!/^[0-9a-f-]{36}$/.test(org)) notFound();
  const { supabase } = await requireAdmin(`/app/admin/clienti/${org}`);
  const [{ t, locale }, customerRes, subsRes, billingRes, invoicesRes, issuerRes, plansRes] = await Promise.all([
    editorTranslator(),
    supabase.rpc("admin_get_customer", { p_org: org }),
    supabase.from("subscriptions").select("*").eq("organization_id", org).order("starts_on", { ascending: false }),
    supabase.from("billing_profiles").select("*").eq("organization_id", org).maybeSingle(),
    supabase.from("invoices").select(INVOICE_COLUMNS).eq("organization_id", org).order("created_at", { ascending: false }),
    supabase.from("billing_issuer").select("default_tax_name, default_tax_rate, default_currency").eq("id", true).maybeSingle(),
    supabase.rpc("admin_get_plans"),
  ]);
  const [{ data: territoryRows }, { data: referralRow }] = await Promise.all([
    supabase.from("territories").select(TERRITORY_COLUMNS).eq("active", true),
    supabase.rpc("admin_customer_referral", { p_organization: org }),
  ]);
  const referral = referralRow as CustomerReferral | null;
  const territories = (territoryRows ?? []) as Territory[];
  const c = customerRes.data as Customer | null;
  if (!c) notFound();
  const subs = (subsRes.data ?? []) as Subscription[];
  const active = subs.find((s) => s.status === "active") ?? null;
  const past = subs.filter((s) => s !== active);
  const billing = (billingRes.data ?? null) as Billing | null;
  const issuer = (issuerRes.data ?? { default_tax_name: "IVA", default_tax_rate: 0, default_currency: "EUR" }) as Issuer;
  const plans = ((plansRes.data ?? []) as { key: string }[]).map((p) => p.key).filter((p) => p !== "free");
  const signup = SIGNUPS.find((s) => s === c.signup_source);
  const b = (key: LeafKeys<Messages["editor"]["adm"]["cust"]["billing"]>) => t(`editor.adm.cust.billing.${key}`);
  const field = (name: keyof Billing, label: string, extra: Record<string, unknown> = {}) => (
    <label className="ed-field">
      {label}
      <input name={name} className="ed-input" defaultValue={billing?.[name] ?? (name === "legal_name" ? c.name : name === "country" ? c.country : "")} {...extra} />
    </label>
  );

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin/clienti" />
      <Link href="/app/admin/clienti" className="text-sm font-semibold text-muted">
        ← {t("editor.adm.cust.back")}
      </Link>
      <section className="ed-card flex flex-col gap-2">
        <h2 className="text-xl font-bold break-words" data-testid="customer-name">
          {c.name}
        </h2>
        <p className="text-sm text-muted">
          {t("editor.adm.cust.joined", { date: day(c.created_at, locale) })}
          {signup ? ` · ${t("editor.adm.cust.source", { source: t(`editor.adm.dash.signup.${signup}`) })}` : ""}
        </p>
        <h3 className="mt-2 font-semibold">{t("editor.adm.cust.members")}</h3>
        <ul className="text-sm">
          {c.members.map((m) => (
            <li key={m.email} className="break-all">
              {m.email} · <span className="text-muted">{t(`editor.adm.cust.roles.${m.role}`)}</span>
            </li>
          ))}
        </ul>
        <h3 className="mt-2 font-semibold">{t("editor.adm.cust.pagesTitle")}</h3>
        <ul className="flex flex-col gap-2 text-sm" data-testid="customer-pages">
          {c.pages.map((p) => (
            <li key={p.id} className="break-words">
              <details>
                <summary className="cursor-pointer">
                  {textIn(p.name, "es")} · <span className="text-muted">/{p.slug}</span> ·{" "}
                  <span className={p.territory_id ? "text-muted" : "font-semibold text-[#b42318] dark:text-[#ff8a80]"}>
                    {p.territory_id ? territoryPath(territories, p.territory_id, locale) : t("editor.adm.terr.missing")}
                  </span>
                </summary>
                <div className="mt-2">
                  <ActionForm action={adminSetProfileTerritory.bind(null, p.id)} submitLabel={t("editor.save")} pendingLabel={t("editor.saving")} variant="soft">
                    <TerritorySelect
                      territories={territories}
                      value={p.territory_id}
                      lang={locale}
                      country={c.country}
                      label={t("editor.details.territory")}
                      none={t("editor.details.territoryNone")}
                    />
                  </ActionForm>
                </div>
              </details>
            </li>
          ))}
        </ul>
        {referral ? (
          <div className="mt-2 flex flex-col gap-2" data-testid="customer-referral">
            <h3 className="font-semibold">{t("editor.adm.agree.broughtBy")}</h3>
            <p className="text-sm break-all">
              {referral.partner_email ?? "—"} · {referral.partner_code ?? ""} ·{" "}
              <strong>{Number(referral.effective)} %</strong>
              {referral.percent !== null ? ` · ${t("editor.adm.agree.special")}` : ""}
            </p>
            <ActionForm action={adminSetReferralPercent.bind(null, c.id)} submitLabel={t("editor.save")} pendingLabel={t("editor.saving")} variant="soft" testId="referral-percent-form">
              <label className="ed-field">
                {t("editor.adm.agree.customerPercent")}
                <input
                  name="percent"
                  inputMode="decimal"
                  className="ed-input"
                  defaultValue={referral.percent !== null ? String(Number(referral.percent)) : ""}
                  placeholder={String(Number(referral.partner_percent ?? referral.kind_percent))}
                />
              </label>
              <p className="ed-hint">{t("editor.adm.agree.customerHint", { percent: Number(referral.partner_percent ?? referral.kind_percent) })}</p>
            </ActionForm>
          </div>
        ) : null}
        <Link href={`/app/statistiche/${c.id}`} className="ed-button self-start" data-variant="soft" data-testid="customer-stats">
          {t("editor.adm.cust.statsLink")}
        </Link>
      </section>

      <section className="ed-card flex flex-col gap-3" aria-labelledby="sub-title">
        <h2 id="sub-title" className="font-semibold">
          {t("editor.adm.cust.sub.title")}
        </h2>
        <p className="ed-hint">{t("editor.adm.cust.sub.hint")}</p>
        {!active ? <p className="text-sm text-muted">{t("editor.adm.cust.sub.none")}</p> : null}
        <SubscriptionForm t={t} orgId={c.id} sub={active} plans={plans} currency={c.currency} />
        {active ? (
          <ActionForm action={adminEndSubscription.bind(null, active.id)} submitLabel={t("editor.adm.cust.sub.end")} pendingLabel={t("editor.saving")} variant="danger" />
        ) : null}
        {past.length > 0 ? (
          <>
            <h3 className="text-sm font-semibold text-muted">{t("editor.adm.cust.sub.history")}</h3>
            <ul className="text-sm text-muted">
              {past.map((s) => (
                <li key={s.id}>
                  {s.plan_key.toUpperCase()} · {money(s.amount_cents, s.currency, locale)} / {t(`editor.adm.cust.sub.${s.period}`)} · {day(s.starts_on, locale)} – {day(s.ends_on, locale)}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>

      <section className="ed-card flex flex-col gap-3" aria-labelledby="billing-title">
        <h2 id="billing-title" className="font-semibold">
          {b("title")}
        </h2>
        <ActionForm action={adminSaveBilling.bind(null, c.id)} submitLabel={b("save")} pendingLabel={t("editor.saving")} testId="billing-form">
          <div className="grid gap-3 sm:grid-cols-2">
            {field("legal_name", b("legalName"), { required: true, maxLength: 160 })}
            {field("tax_id", b("taxId"), { maxLength: 40 })}
            {field("address", b("address"), { maxLength: 200 })}
            {field("postal_code", b("postal"), { maxLength: 20 })}
            {field("city", b("city"), { maxLength: 100 })}
            {field("country", b("country"), { maxLength: 2 })}
            {field("email", b("email"), { type: "email", maxLength: 160 })}
          </div>
        </ActionForm>
      </section>

      <section className="ed-card flex flex-col gap-3" aria-labelledby="invoice-new-title">
        <h2 id="invoice-new-title" className="font-semibold">
          {t("editor.adm.inv.new")}
        </h2>
        <p className="ed-hint">{t("editor.adm.inv.linesHint")}</p>
        <ActionForm action={adminIssueInvoice.bind(null, c.id)} submitLabel={t("editor.adm.inv.issue")} pendingLabel={t("editor.saving")} testId="invoice-form">
          <label className="ed-field">
            {t("editor.adm.inv.date")}
            <input type="date" name="date" className="ed-input" defaultValue={new Date().toISOString().slice(0, 10)} />
          </label>
          {Array.from({ length: LINES }, (_, i) => (
            <fieldset key={i} className="grid gap-2 sm:grid-cols-[1fr_6rem_8rem]">
              <legend className="text-sm font-semibold text-muted">{t("editor.adm.inv.line", { n: i + 1 })}</legend>
              <label className="ed-field">
                <span className="sr-only">{t("editor.adm.inv.description")}</span>
                <input name={`d${i}`} maxLength={200} placeholder={t("editor.adm.inv.description")} className="ed-input" data-testid={`invoice-d${i}`} />
              </label>
              <label className="ed-field">
                <span className="sr-only">{t("editor.adm.inv.quantity")}</span>
                <input name={`q${i}`} inputMode="decimal" placeholder={t("editor.adm.inv.quantity")} defaultValue="1" className="ed-input" />
              </label>
              <label className="ed-field">
                <span className="sr-only">{t("editor.adm.inv.price")}</span>
                <input name={`p${i}`} inputMode="decimal" placeholder={t("editor.adm.inv.price")} className="ed-input" data-testid={`invoice-p${i}`} />
              </label>
            </fieldset>
          ))}
          <div className="grid grid-cols-3 gap-2">
            <label className="ed-field">
              {t("editor.adm.inv.taxName")}
              <input name="tax_name" maxLength={20} className="ed-input" defaultValue={issuer.default_tax_name} />
            </label>
            <label className="ed-field">
              {t("editor.adm.inv.taxRate")}
              <input name="tax_rate" inputMode="decimal" className="ed-input" defaultValue={String(issuer.default_tax_rate)} />
            </label>
            <label className="ed-field">
              {t("editor.adm.inv.currency")}
              <input name="currency" maxLength={3} className="ed-input uppercase" defaultValue={active?.currency ?? issuer.default_currency} />
            </label>
          </div>
          <label className="ed-field">
            {t("editor.adm.inv.note")}
            <textarea name="note" maxLength={600} rows={2} className="ed-input" />
          </label>
        </ActionForm>
      </section>

      <section className="ed-card flex flex-col gap-2" aria-labelledby="invoice-list-title">
        <h2 id="invoice-list-title" className="font-semibold">
          {t("editor.adm.inv.list")}
        </h2>
        <InvoiceList invoices={(invoicesRes.data ?? []) as Invoice[]} t={t} locale={locale} />
      </section>
    </div>
  );
}
