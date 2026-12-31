import { ActionForm } from "@/components/editor/action-form";
import { money, type Invoice } from "@/lib/billing";
import type { Translator } from "@/lib/i18n/translator";

import { adminCancelInvoice, adminInvoicePaid } from "./billing-actions";
import { day } from "./dash-parts";

const PDF_LANGS = ["es", "en", "it", "de", "ru"] as const;

/* Elenco delle fatture con Pagata, Annulla (rettificativa) e PDF nelle 5 lingue. */
export function InvoiceList({ invoices, t, locale, showCustomer }: { invoices: Invoice[]; t: Translator; locale: string; showCustomer?: boolean }) {
  if (invoices.length === 0) return <p className="text-muted">{t("editor.adm.inv.empty")}</p>;
  const codes = new Map(invoices.map((i) => [i.id, i.code]));
  return (
    <ul className="divide-y divide-line" data-testid="invoice-list">
      {invoices.map((inv) => (
        <li key={inv.id} className="flex flex-col gap-2 py-3" data-testid={`invoice-${inv.code}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono font-semibold">{inv.code}</span>
            <span className="ed-badge" data-status={inv.status === "paid" ? "published" : undefined}>
              {inv.kind === "credit" ? t("editor.adm.inv.creditTag") : t(`editor.adm.inv.status.${inv.status}`)}
            </span>
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <span className="text-muted">
              {day(inv.issued_on, locale)}
              {showCustomer ? ` · ${inv.customer.name}` : ""}
            </span>
            <span className="font-semibold tabular-nums">{money(inv.total_cents, inv.currency, locale)}</span>
          </div>
          {inv.corrects ? (
            <p className="text-xs text-muted">{t("editor.adm.inv.corrects", { code: codes.get(inv.corrects) ?? "" })}</p>
          ) : null}
          {inv.paid_on ? <p className="text-xs text-muted">{t("editor.adm.inv.paidOn", { date: day(inv.paid_on, locale) })}</p> : null}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">{t("editor.adm.inv.pdf")}:</span>
            {PDF_LANGS.map((lang) => (
              <a key={lang} href={`/app/admin/fatture/${inv.id}/pdf?lang=${lang}`} className="ed-button" data-variant="soft" data-testid={`invoice-pdf-${lang}`}>
                {lang.toUpperCase()}
              </a>
            ))}
          </div>
          {inv.kind === "invoice" && inv.status !== "cancelled" ? (
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold">{t("editor.adm.inv.manage")}</summary>
              <div className="mt-2 flex flex-col gap-3">
                <ActionForm
                  action={adminInvoicePaid.bind(null, inv.id, inv.status !== "paid")}
                  submitLabel={inv.status === "paid" ? t("editor.adm.inv.markUnpaid") : t("editor.adm.inv.markPaid")}
                  pendingLabel={t("editor.saving")}
                  variant="soft"
                  testId={`invoice-paid-${inv.code}`}
                />
                <ActionForm
                  action={adminCancelInvoice.bind(null, inv.id)}
                  submitLabel={t("editor.adm.inv.cancel")}
                  pendingLabel={t("editor.saving")}
                  variant="danger"
                  testId={`invoice-cancel-${inv.code}`}
                >
                  <label className="ed-field">
                    {t("editor.adm.inv.reason")}
                    <input name="reason" required maxLength={300} className="ed-input" />
                  </label>
                </ActionForm>
              </div>
            </details>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
