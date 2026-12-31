"use server";

import { refresh as refreshRoute } from "next/cache";

import type { ActionState } from "@/components/editor/action-form";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";

/*
 * Agenti territoriali e provvigioni (docs/PIANO-TERRITORI.md). Le funzioni del
 * database ricontrollano admin e doppio fattore e scrivono nel registro.
 */

const UUID = /^[0-9a-f-]{36}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

async function done(error: { message: string; code?: string } | null): Promise<ActionState> {
  const { t } = await editorTranslator();
  if (error) {
    console.error("Admin (territori):", error.message);
    return { error: t(error.code === "DT022" ? "editor.adm.terr.errorOverlap" : "editor.errorGeneric") };
  }
  refreshRoute();
  return { ok: t("editor.adm.cust.saved") };
}

export async function adminSetTerritoryAgent(territoryId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/territori");
  const partner = text(form, "partner");
  const percent = Number(text(form, "percent").replace(",", "."));
  if (!UUID.test(territoryId) || !UUID.test(partner) || !(percent > 0 && percent <= 50)) {
    const { t } = await editorTranslator();
    return { error: t("editor.adm.terr.errorAgent") };
  }
  const { error } = await supabase.rpc("admin_set_territory_agent", {
    p_territory: territoryId,
    p_partner: partner,
    p_percent: Math.round(percent * 100) / 100,
    p_starts_on: DATE.test(text(form, "starts")) ? text(form, "starts") : null,
  });
  return done(error);
}

export async function adminEndTerritoryAgent(agentId: string): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/territori");
  const { error } = await supabase.rpc("admin_end_territory_agent", { p_agent: agentId, p_ends_on: null });
  return done(error);
}

export async function adminSetProfileTerritory(profileId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/clienti");
  const territory = text(form, "territory");
  const { error } = await supabase.rpc("admin_set_profile_territory", { p_profile: profileId, p_territory: UUID.test(territory) ? territory : null });
  return done(error);
}

export async function adminPayCommissions(partnerId: string, currency: string): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/provvigioni");
  const { error } = await supabase.rpc("admin_mark_commissions_paid", { p_partner: partnerId, p_currency: currency, p_paid_on: null });
  return done(error);
}

/** Percentuale vuota = torna alla proposta (null); altrimenti 0–50 con due decimali. */
function percentOf(form: FormData): number | null | undefined {
  const raw = text(form, "percent").replace(",", ".");
  if (raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 && n <= 50 ? Math.round(n * 100) / 100 : undefined;
}

/** Accordo del partner sui clienti che porta (vuoto = proposta del tipo). */
export async function adminSetPartnerPercent(partnerId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin("/app/admin/partner");
  const percent = percentOf(form);
  if (percent === undefined) {
    const { t } = await editorTranslator();
    return { error: t("editor.adm.terr.errorPercent") };
  }
  const { error } = await supabase.rpc("admin_set_partner_percent", { p_partner: partnerId, p_percent: percent as number });
  return done(error);
}

/** Accordo particolare per un solo cliente (vuoto = percentuale del partner). */
export async function adminSetReferralPercent(organizationId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin(`/app/admin/clienti/${organizationId}`);
  const percent = percentOf(form);
  if (percent === undefined) {
    const { t } = await editorTranslator();
    return { error: t("editor.adm.terr.errorPercent") };
  }
  const { error } = await supabase.rpc("admin_set_referral_percent", { p_organization: organizationId, p_percent: percent as number });
  return done(error);
}
