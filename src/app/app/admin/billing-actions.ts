"use server";

import { refresh as refreshRoute } from "next/cache";

import type { ActionState } from "@/components/editor/action-form";
import { COST_CATEGORIES, COST_FREQUENCIES, linesFromForm, parseCents } from "@/lib/billing";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";
import type { MessageKey } from "@/lib/i18n/translator";

/*
 * Azioni della Panoramica (docs/PIANO-PANORAMICA.md). requireAdmin controlla
 * ruolo e doppio fattore; la RLS e le funzioni del database ricontrollano e
 * scrivono ogni modifica nel registro.
 */

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const date = (form: FormData, name: string) => (DATE.test(text(form, name)) ? text(form, name) : null);
const currency = (form: FormData) => (/^[A-Z]{3}$/.test(text(form, "currency").toUpperCase()) ? text(form, "currency").toUpperCase() : null);
const country = (form: FormData) => (/^[A-Z]{2}$/.test(text(form, "country").toUpperCase()) ? text(form, "country").toUpperCase() : "ES");
const today = () => new Date().toISOString().slice(0, 10);

async function result(
  error: { message: string; code?: string } | null,
  okKey: MessageKey = "editor.adm.cust.saved",
  messages: Record<string, MessageKey> = {},
): Promise<ActionState> {
  const { t } = await editorTranslator();
  if (error) {
    console.error("Admin (fatture):", error.message);
    return { error: t(messages[error.code ?? ""] ?? "editor.errorGeneric") };
  }
  refreshRoute();
  return { ok: t(okKey) };
}

export async function adminSaveSubscription(orgId: string, subId: string | null, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin(`/app/admin/clienti/${orgId}`);
  const amount = parseCents(text(form, "amount"));
  const row = {
    organization_id: orgId,
    plan_key: text(form, "plan"),
    period: text(form, "period") === "monthly" ? "monthly" : "yearly",
    amount_cents: amount,
    currency: currency(form),
    starts_on: date(form, "starts") ?? today(),
    renews_on: date(form, "renews"),
    ends_on: date(form, "ends"),
    status: date(form, "ends") && date(form, "ends")! < today() ? "ended" : "active",
    note: text(form, "note").slice(0, 500),
  };
  if (amount === null || !row.currency || !row.plan_key) return result({ message: "dati non validi" });
  const { error } = subId
    ? await supabase.from("subscriptions").update(row).eq("id", subId)
    : await supabase.from("subscriptions").insert(row);
  return result(error);
}

export async function adminEndSubscription(subId: string): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/clienti");
  const { error } = await supabase.from("subscriptions").update({ status: "ended", ends_on: today() }).eq("id", subId);
  return result(error);
}

export async function adminSaveBilling(orgId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin(`/app/admin/clienti/${orgId}`);
  const { error } = await supabase.from("billing_profiles").upsert({
    organization_id: orgId,
    legal_name: text(form, "legal_name").slice(0, 160),
    tax_id: text(form, "tax_id").slice(0, 40),
    address: text(form, "address").slice(0, 200),
    postal_code: text(form, "postal_code").slice(0, 20),
    city: text(form, "city").slice(0, 100),
    country: country(form),
    email: text(form, "email").slice(0, 160),
  });
  return result(error);
}

export async function adminIssueInvoice(orgId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin(`/app/admin/clienti/${orgId}`);
  const lines = linesFromForm(form);
  const rate = Number(text(form, "tax_rate").replace(",", "."));
  if (!lines) {
    const { t } = await editorTranslator();
    return { error: t("editor.adm.inv.errorLines") };
  }
  const { error } = await supabase.rpc("admin_issue_invoice", {
    p_org: orgId,
    p_issued_on: date(form, "date") ?? today(),
    p_lines: lines,
    p_tax_name: text(form, "tax_name").slice(0, 20) || "IVA",
    p_tax_rate: Number.isFinite(rate) ? rate : -1,
    p_currency: currency(form) ?? "",
    p_note: text(form, "note").slice(0, 600),
  });
  return result(error, "editor.adm.inv.issued", { DT011: "editor.adm.inv.errorDate", DT012: "editor.adm.inv.errorIssuer" });
}

export async function adminInvoicePaid(id: string, paid: boolean): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/fatture");
  const { error } = await supabase.rpc("admin_set_invoice_paid", { p_id: id, p_paid_on: paid ? today() : null });
  return result(error);
}

export async function adminCancelInvoice(id: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/fatture");
  const { error } = await supabase.rpc("admin_cancel_invoice", { p_id: id, p_reason: text(form, "reason").slice(0, 300) });
  return result(error, "editor.adm.inv.issued");
}

export async function adminSaveIssuer(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/fatture");
  const rate = Number(text(form, "default_tax_rate").replace(",", "."));
  const { error } = await supabase
    .from("billing_issuer")
    .update({
      name: text(form, "name").slice(0, 160),
      tax_id: text(form, "tax_id").slice(0, 40),
      address: text(form, "address").slice(0, 200),
      postal_code: text(form, "postal_code").slice(0, 20),
      city: text(form, "city").slice(0, 100),
      country: country(form),
      email: text(form, "email").slice(0, 160),
      invoice_series: text(form, "invoice_series").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "DT",
      default_tax_name: text(form, "default_tax_name").slice(0, 20) || "IVA",
      default_tax_rate: Number.isFinite(rate) && rate >= 0 && rate <= 50 ? rate : 0,
      default_currency: currency(form) ?? "EUR",
      footer: text(form, "footer").slice(0, 600),
    })
    .eq("id", true);
  return result(error);
}

export async function adminSaveCost(costId: string | null, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/costi");
  const amount = parseCents(text(form, "amount"));
  const category = COST_CATEGORIES.find((c) => c === text(form, "category")) ?? "other";
  const frequency = COST_FREQUENCIES.find((f) => f === text(form, "frequency"));
  const row = {
    name: text(form, "name").slice(0, 120),
    category,
    amount_cents: amount,
    currency: currency(form),
    frequency,
    starts_on: date(form, "starts") ?? today(),
    ends_on: date(form, "ends"),
    note: text(form, "note").slice(0, 500),
  };
  if (amount === null || !row.currency || !frequency || !row.name || (row.ends_on && row.ends_on < row.starts_on)) {
    const { t } = await editorTranslator();
    return { error: t("editor.adm.cost.error") };
  }
  const { error } = costId ? await supabase.from("costs").update(row).eq("id", costId) : await supabase.from("costs").insert(row);
  return result(error);
}

export async function adminDeleteCost(costId: string): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/costi");
  const { error } = await supabase.from("costs").delete().eq("id", costId);
  return result(error);
}
