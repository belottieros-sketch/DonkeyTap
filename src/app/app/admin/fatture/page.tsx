import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { INVOICE_COLUMNS, type Invoice } from "@/lib/billing";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";
import type { LeafKeys, Messages } from "@/lib/i18n/translator";

import { LoadingBlock } from "../../loading-block";
import { AdminNav } from "../admin-nav";
import { adminSaveIssuer } from "../billing-actions";
import { InvoiceList } from "../invoice-list";

/*
 * Fatture (docs/PIANO-PANORAMICA.md): i dati dell'emittente (si cambiano qui se
 * la società cambia paese) e tutte le fatture emesse. Una nuova fattura si
 * emette dalla scheda del cliente.
 */

type Issuer = {
  name: string;
  tax_id: string;
  address: string;
  postal_code: string;
  city: string;
  country: string;
  email: string;
  invoice_series: string;
  default_tax_name: string;
  default_tax_rate: number;
  default_currency: string;
  footer: string;
};

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Invoices />
    </Suspense>
  );
}

async function Invoices() {
  const { supabase } = await requireAdmin("/app/admin/fatture");
  const [{ t, locale }, issuerRes, invoicesRes] = await Promise.all([
    editorTranslator(),
    supabase.from("billing_issuer").select("*").eq("id", true).maybeSingle(),
    supabase.from("invoices").select(INVOICE_COLUMNS).order("created_at", { ascending: false }).limit(500),
  ]);
  const issuer = (issuerRes.data ?? {}) as Partial<Issuer>;
  const k = (key: LeafKeys<Messages["editor"]["adm"]["inv"]["issuer"]>) => t(`editor.adm.inv.issuer.${key}`);
  const b = (key: LeafKeys<Messages["editor"]["adm"]["cust"]["billing"]>) => t(`editor.adm.cust.billing.${key}`);
  const field = (name: keyof Issuer, label: string, extra: Record<string, unknown> = {}) => (
    <label className="ed-field">
      {label}
      <input name={name} className="ed-input" defaultValue={String(issuer[name] ?? "")} data-testid={`issuer-${name}`} {...extra} />
    </label>
  );

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin/fatture" />
      <section className="ed-card flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t("editor.adm.inv.title")}</h2>
        <p className="text-sm text-muted">{t("editor.adm.inv.intro")}</p>
      </section>
      <section className="ed-card flex flex-col gap-3" aria-labelledby="issuer-title">
        <h2 id="issuer-title" className="font-semibold">
          {k("title")}
        </h2>
        <p className="ed-hint">{k("hint")}</p>
        <ActionForm action={adminSaveIssuer} submitLabel={k("save")} pendingLabel={t("editor.saving")} testId="issuer-form">
          <div className="grid gap-3 sm:grid-cols-2">
            {field("name", k("name"), { maxLength: 160 })}
            {field("tax_id", b("taxId"), { maxLength: 40 })}
            {field("address", b("address"), { maxLength: 200 })}
            {field("postal_code", b("postal"), { maxLength: 20 })}
            {field("city", b("city"), { maxLength: 100 })}
            {field("country", b("country"), { maxLength: 2 })}
            {field("email", b("email"), { type: "email", maxLength: 160 })}
            {field("invoice_series", k("series"), { maxLength: 8 })}
            {field("default_tax_name", k("defaultTax"), { maxLength: 20 })}
            {field("default_tax_rate", k("defaultRate"), { inputMode: "decimal" })}
            {field("default_currency", k("defaultCurrency"), { maxLength: 3 })}
          </div>
          <label className="ed-field">
            {k("footer")}
            <textarea name="footer" rows={2} maxLength={600} className="ed-input" defaultValue={issuer.footer ?? ""} />
          </label>
        </ActionForm>
      </section>
      <section className="ed-card flex flex-col gap-2" aria-labelledby="invoices-title">
        <h2 id="invoices-title" className="font-semibold">
          {t("editor.adm.inv.list")}
        </h2>
        <InvoiceList invoices={(invoicesRes.data ?? []) as Invoice[]} t={t} locale={locale} showCustomer />
      </section>
    </div>
  );
}
