"use server";

import { redirect } from "next/navigation";

import { adminNext } from "@/lib/editor/admin";
import { editorTranslator, requireUser } from "@/lib/editor/context";

/*
 * Secondo fattore dell'admin (T6, TOTP di Supabase Auth). Il segreto lo
 * custodisce Supabase; qui passano solo il QR da inquadrare e il codice.
 */

export type MfaState = { error?: string; factorId?: string; qr?: string; secret?: string } | null;

export async function enrollTotp(): Promise<MfaState> {
  const { t } = await editorTranslator();
  const { supabase } = await requireUser("/app/admin/sicurezza");
  // Un tentativo lasciato a metà blocca un nuovo inizio: si toglie.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const factor of factors?.all ?? []) {
    if (factor.factor_type === "totp" && factor.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: factor.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `DonkeyTap ${Date.now()}` });
  if (error || !data) {
    console.error("Doppio fattore non avviato", error?.message);
    return { error: t("editor.errorGeneric") };
  }
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

export async function verifyTotp(prev: MfaState, form: FormData): Promise<MfaState> {
  const { t } = await editorTranslator();
  const { supabase } = await requireUser("/app/admin/sicurezza");
  const code = String(form.get("code") ?? "").replace(/\s+/g, "");
  const factorId = String(form.get("factor") ?? "");
  if (!/^\d{6}$/.test(code) || !factorId) return { ...prev, error: t("editor.adm.security.error") };
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { ...prev, error: t("editor.adm.security.error") };
  redirect(adminNext(form.get("next")));
}
