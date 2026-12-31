import { INVOICE_COLUMNS, type Invoice } from "@/lib/billing";
import { isLocale } from "@/lib/i18n/config";
import { getTranslator, type LeafKeys, type Messages } from "@/lib/i18n/translator";
import { invoicePdf } from "@/lib/invoice-pdf";
import { loadCardFonts } from "@/lib/qr-fonts";
import { createSessionClient } from "@/lib/supabase/server-client";

/*
 * PDF di una fattura (docs/PIANO-PANORAMICA.md), nella lingua scelta (?lang=).
 * La legge solo l'admin con il doppio fattore: lo decide la RLS di invoices.
 */

export async function GET(request: Request, ctx: RouteContext<"/app/admin/fatture/[id]/pdf">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return missing();
  const supabase = await createSessionClient();
  const { data } = await supabase.from("invoices").select(INVOICE_COLUMNS).eq("id", id).maybeSingle();
  if (!data) return missing();
  const inv = data as Invoice;
  let corrects: string | null = null;
  if (inv.corrects) {
    const { data: original } = await supabase.from("invoices").select("code").eq("id", inv.corrects).maybeSingle();
    corrects = original?.code ?? null;
  }
  const param = new URL(request.url).searchParams.get("lang") ?? "es";
  const lang = isLocale(param) ? param : "es";
  const [t, fonts] = await Promise.all([getTranslator(lang), loadCardFonts()]);
  const k = (key: LeafKeys<Messages["editor"]["adm"]["inv"]>) => t(`editor.adm.inv.${key}`);
  const pdf = await invoicePdf(
    inv,
    {
      title: k("pdfTitle"),
      credit: k("pdfCredit"),
      number: k("pdfNumber"),
      date: k("pdfDate"),
      from: k("pdfFrom"),
      to: k("pdfTo"),
      taxId: k("pdfTaxId"),
      description: k("description"),
      quantity: k("pdfQty"),
      unit: k("pdfUnit"),
      amount: k("pdfAmount"),
      subtotal: k("subtotal"),
      tax: `${inv.tax_name} ${new Intl.NumberFormat(lang).format(inv.tax_rate)} %`,
      total: k("total"),
      corrects: corrects ? t("editor.adm.inv.corrects", { code: corrects }) : null,
      paid: inv.paid_on ? t("editor.adm.inv.paidOn", { date: new Date(`${inv.paid_on}T12:00:00Z`).toLocaleDateString(lang, { timeZone: "UTC" }) }) : null,
    },
    fonts,
    lang,
  );
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${inv.code}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}

function missing() {
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
}
