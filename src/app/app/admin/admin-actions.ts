"use server";

import { refresh as refreshRoute, updateTag } from "next/cache";

import type { ActionState } from "@/components/editor/action-form";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";

/*
 * Azioni dell'admin (T6). requireAdmin controlla ruolo e doppio fattore; le
 * funzioni del database ricontrollano e scrivono ogni azione nel registro.
 */

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

async function done(error: { message: string } | null, slug?: string): Promise<ActionState> {
  const { t } = await editorTranslator();
  if (error) {
    console.error("Admin:", error.message);
    return { error: t("editor.errorGeneric") };
  }
  if (slug) updateTag(`profile:${slug}`);
  refreshRoute();
  return { ok: t("editor.adm.pages.saved") };
}

export async function adminSaveProfile(profileId: string, slug: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/pagine");
  const { error } = await supabase.rpc("admin_update_profile", {
    p_profile: profileId,
    p_verified: form.get("verified") === "on",
    p_founder: form.get("founder") === "on",
    p_status: form.get("suspended") === "on" ? "suspended" : text(form, "previous") === "suspended" ? "draft" : undefined,
  });
  return done(error, slug);
}

export async function adminSetModule(profileId: string, slug: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/pagine");
  const until = text(form, "until");
  const { error } = await supabase.rpc("admin_set_module", {
    p_profile: profileId,
    p_module: text(form, "module"),
    p_on: form.get("on") === "1",
    p_until: /^\d{4}-\d{2}-\d{2}$/.test(until) ? `${until}T23:59:59Z` : undefined,
  });
  return done(error, slug);
}

export async function adminSetPartner(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase } = await requireAdmin("/app/admin/partner");
  const kind = text(form, "kind");
  const { data, error } = await supabase.rpc("admin_set_partner", {
    p_email: text(form, "email").toLowerCase(),
    p_kind: kind === "agent" ? "agent" : "referrer",
    p_active: form.get("active") === "on",
  });
  if (error) return done(error);
  const result = (data ?? {}) as { status?: string; code?: string };
  if (result.status === "user_not_found") return { error: t("editor.adm.partners.notFound") };
  refreshRoute();
  return { ok: t("editor.adm.partners.saved", { code: result.code ?? "" }) };
}

export async function adminCloseReport(id: number): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/segnalazioni");
  const { error } = await supabase.rpc("admin_close_report", { p_id: id });
  return done(error);
}

/** Pagine consentite a un'organizzazione (registrazione libera): vuoto = nessun limite. */
export async function adminSetProfileLimit(organizationId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/pagine");
  const raw = text(form, "limit");
  const limit = raw === "" ? null : Number(raw);
  if (limit !== null && (!Number.isInteger(limit) || limit < 0 || limit > 1000)) {
    const { t } = await editorTranslator();
    return { error: t("editor.adm.settings.invalid") };
  }
  const { error } = await supabase.rpc("admin_set_profile_limit", { p_org: organizationId, p_limit: limit });
  return done(error);
}

/** Interruttore e limiti della registrazione libera (platform_settings). */
export async function adminSaveSettings(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/impostazioni");
  const { t } = await editorTranslator();
  const numbers = ["open_profile_limit", "open_signups_per_network_day", "open_signups_per_hour"] as const;
  const values: [string, boolean | number | string][] = [["open_signup", form.get("open_signup") === "on"]];
  for (const key of numbers) {
    const value = Number(text(form, key));
    if (!Number.isInteger(value) || value < 0 || value > 1000) return { error: t("editor.adm.settings.invalid") };
    values.push([key, value]);
  }
  const email = text(form, "contact_email").toLowerCase();
  if (email && !/^[^@\s<>"]{1,64}@[a-z0-9.-]{1,120}\.[a-z]{2,24}$/.test(email)) {
    return { error: t("editor.adm.settings.invalidEmail") };
  }
  values.push(["contact_email", email]);
  for (const [key, value] of values) {
    const { error } = await supabase.rpc("admin_set_setting", { p_key: key, p_value: value });
    if (error) return done(error);
  }
  return { ok: t("editor.adm.pages.saved") };
}

/* Piani e prezzi del sito (decisione di Eros del 2026-12-24): dopo ogni modifica
   la pagina Prezzi si aggiorna subito (tag "plans"). */

/** «10», «12,50» o «12.50» → centesimi; null se non è un prezzo valido. */
function cents(value: string): number | null {
  const clean = value.replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

async function plansDone(error: { message: string } | null): Promise<ActionState> {
  if (!error) updateTag("plans");
  return done(error);
}

export async function adminSavePlan(key: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/impostazioni");
  const { t } = await editorTranslator();
  const raw = text(form, "max_profiles");
  const max = raw === "" ? null : Number(raw);
  if (max !== null && (!Number.isInteger(max) || max < 1 || max > 1000)) return { error: t("editor.adm.plans.invalidPages") };
  const { error } = await supabase.rpc("admin_set_plan", {
    p_key: key,
    p_visible: form.get("visible") === "on",
    // null = nessun limite (Enterprise)
    p_max_profiles: max as number,
  });
  return plansDone(error);
}

export async function adminSavePlanPrice(key: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/impostazioni");
  const { t } = await editorTranslator();
  const currency = text(form, "currency").toUpperCase();
  const yearly = cents(text(form, "yearly"));
  const monthly = cents(text(form, "monthly"));
  if (!/^[A-Z]{3}$/.test(currency)) return { error: t("editor.adm.plans.invalidCurrency") };
  if (yearly === null || monthly === null) return { error: t("editor.adm.plans.invalidPrice") };
  const { error } = await supabase.rpc("admin_set_plan_price", {
    p_key: key,
    p_currency: currency,
    p_yearly: yearly,
    p_monthly: monthly,
  });
  return plansDone(error);
}

export async function adminDeletePlanPrice(key: string, currency: string): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/impostazioni");
  const { error } = await supabase.rpc("admin_delete_plan_price", { p_key: key, p_currency: currency });
  return plansDone(error);
}

/** Richiesta di licenza gratuita: approva (con le pagine consentite) o rifiuta. */
export async function adminReviewLicence(id: string, approve: boolean, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/licenze");
  const { t } = await editorTranslator();
  const raw = text(form, "pages");
  const pages = raw === "" ? null : Number(raw);
  if (approve && pages !== null && (!Number.isInteger(pages) || pages < 1 || pages > 1000)) {
    return { error: t("editor.adm.settings.invalid") };
  }
  const { data, error } = await supabase.rpc("admin_review_license_request", { p_id: id, p_approve: approve, p_pages: pages });
  if (error) {
    console.error("Admin:", error.message);
    return { error: t("editor.errorGeneric") };
  }
  refreshRoute();
  return { ok: approve ? `${t("editor.adm.licences.approvedOk")} ${String(data ?? "")}` : t("editor.adm.licences.rejectedOk") };
}

/** Totale delle licenze gratuite mostrato sul sito. */
export async function adminSaveLicenceTotal(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/licenze");
  const total = Number(text(form, "total"));
  if (!Number.isInteger(total) || total < 0 || total > 1_000_000) {
    const { t } = await editorTranslator();
    return { error: t("editor.adm.licences.invalidTotal") };
  }
  const { error } = await supabase.rpc("admin_set_setting", { p_key: "free_licences_total", p_value: total });
  if (!error) updateTag("licences");
  return done(error);
}

/** Admin → Messaggi (fase 5): segna letto o chiudi un messaggio del sito. */
export async function adminSetContactStatus(id: string, status: "read" | "closed"): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/messaggi");
  if (status !== "read" && status !== "closed") {
    const { t } = await editorTranslator();
    return { error: t("editor.errorGeneric") };
  }
  const { error } = await supabase.rpc("admin_set_contact_status", { p_id: id, p_status: status });
  if (!error) refreshRoute();
  return done(error);
}
