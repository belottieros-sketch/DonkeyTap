"use server";

import { headers } from "next/headers";

import type { ActionState } from "@/components/editor/action-form";
import { guestTranslator } from "@/lib/guest";
import { createPublicClient } from "@/lib/supabase/public-client";

const REASONS = new Set(["impersonation", "wrong_info", "offensive", "scam", "other"]);

/**
 * Segnalazione di una pagina (T6), senza account. L'indirizzo di rete serve
 * solo a limitare gli abusi: il database lo trasforma in un codice cifrato
 * che cambia ogni giorno e non lo salva.
 */
export async function sendReport(slug: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await guestTranslator();
  const reason = String(form.get("reason") ?? "");
  const note = String(form.get("note") ?? "").trim().slice(0, 1000);
  if (!REASONS.has(reason) || !/^[a-z0-9-]{1,40}$/.test(slug)) return { error: t("report.error") };
  const list = await headers();
  const client = list.get("x-real-ip") ?? list.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const { data, error } = await createPublicClient().rpc("report_profile", {
    p_slug: slug,
    p_reason: reason,
    p_note: note || undefined,
    p_client: client,
  });
  if (error) {
    console.error("Segnalazione non registrata", error.message);
    return { error: t("report.error") };
  }
  const status = (data as { status?: string } | null)?.status;
  if (status === "ok") return { ok: t("report.sent") };
  if (status === "wait") return { error: t("report.wait") };
  return { error: t("report.error") };
}
