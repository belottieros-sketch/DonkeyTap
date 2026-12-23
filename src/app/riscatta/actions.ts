"use server";

import { redirect } from "next/navigation";

import type { ActionState } from "@/components/editor/action-form";
import { guestTranslator } from "@/lib/guest";
import { normalizeGiftCode } from "@/lib/partners";
import { createSessionClient } from "@/lib/supabase/server-client";

/** Riscatto di una bozza regalo (T6): chi ha il codice diventa titolare. */
export async function redeemGift(raw: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const code = normalizeGiftCode(raw);
  const { t } = await guestTranslator();
  if (form.get("contract") !== "on") return { error: t("redeem.errorContract") };
  const supabase = await createSessionClient();
  const { data: version } = await supabase.rpc("current_legal_version", { p_key: "owner_contract" });
  const { data, error } = await supabase.rpc("redeem_gift_draft", { p_code: code, p_contract_version: version ?? 0 });
  if (error) {
    console.error("Riscatto non riuscito", error.message);
    return { error: t("auth.errorGeneric") };
  }
  const status = (data as { status?: string } | null)?.status;
  if (status === "ok") redirect("/app");
  if (status === "unauthenticated") redirect(`/accedi?invito=${encodeURIComponent(code)}&next=/riscatta/${encodeURIComponent(code)}`);
  const known = ["not_found", "redeemed", "expired", "own", "wait", "contract"] as const;
  const key = known.find((k) => k === status);
  if (key === "contract") return { error: t("redeem.errorContract") };
  if (key === "not_found") return { error: t("redeem.notFound") };
  return { error: key ? t(`redeem.${key}`) : t("auth.errorGeneric") };
}
