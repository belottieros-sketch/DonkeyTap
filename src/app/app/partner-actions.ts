"use server";

import { refresh as refreshRoute, updateTag } from "next/cache";
import { redirect } from "next/navigation";

import type { ActionState } from "@/components/editor/action-form";
import { editorTranslator, requireUser } from "@/lib/editor/context";
import { removeProfileFiles } from "@/lib/editor/files";

/*
 * Area partner e bozze regalo (T6, docs/PIANO-T6.md). I permessi li
 * controllano le funzioni del database: solo agenti attivi e admin creano
 * bozze, solo chi le ha create (o l'admin) le rinnova o le elimina.
 */

/** Risultato di creazione o rinnovo: il codice si vede solo qui, una volta. */
export type GiftState = { error?: string; ok?: string; code?: string } | null;

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export async function createGift(_prev: GiftState, form: FormData): Promise<GiftState> {
  const { t } = await editorTranslator();
  const { supabase } = await requireUser("/app/partner");
  const name = text(form, "name");
  if (name.length < 1 || name.length > 120) return { error: t("editor.partner.giftErrorName") };
  const partner = text(form, "partner");
  const { data, error } = await supabase.rpc("create_gift_draft", {
    p_name: name,
    p_partner: /^[0-9a-f-]{36}$/.test(partner) ? partner : undefined,
  });
  if (error || !data) {
    console.error("Bozza regalo non creata", error?.message);
    return { error: t("editor.errorGeneric") };
  }
  refreshRoute();
  return { ok: t("editor.partner.giftCreated"), code: (data as { code: string }).code };
}

export async function renewGift(organizationId: string): Promise<GiftState> {
  const { t } = await editorTranslator();
  const { supabase } = await requireUser("/app/partner");
  const { data, error } = await supabase.rpc("renew_gift_code", { p_org: organizationId });
  if (error || !data) {
    console.error("Codice della bozza non rinnovato", error?.message);
    return { error: t("editor.errorGeneric") };
  }
  refreshRoute();
  return { code: data as string };
}

export async function deleteGift(organizationId: string, back: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase } = await requireUser(back);
  if (form.get("confirm") !== "on") return { error: t("editor.partner.giftErrorConfirm") };
  const { data: profiles } = await supabase.from("profiles").select("id").eq("organization_id", organizationId);
  await removeProfileFiles(supabase, (profiles ?? []).map((p) => p.id));
  const { error } = await supabase.rpc("delete_gift_draft", { p_org: organizationId });
  if (error) {
    console.error("Bozza regalo non eliminata", error.message);
    return { error: t("editor.errorGeneric") };
  }
  redirect(back);
}

/**
 * Elimina un'organizzazione con le sue pagine (T6, P7), solo per il titolare:
 * prima i file nello Storage, poi il database (delete_my_organization).
 */
export async function deleteOrganization(organizationId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase } = await requireUser("/app/organizzazione");
  if (form.get("confirm") !== "on") return { error: t("editor.org.deleteError") };
  const { data: profiles } = await supabase.from("profiles").select("id, slug").eq("organization_id", organizationId);
  const { data: member } = await supabase.rpc("is_org_owner", { org: organizationId });
  if (member !== true) return { error: t("editor.org.onlyOwner") };
  await removeProfileFiles(supabase, (profiles ?? []).map((p) => p.id));
  const { data, error } = await supabase.rpc("delete_my_organization", { p_org: organizationId });
  if (error || (data as { status?: string } | null)?.status !== "ok") {
    console.error("Organizzazione non eliminata", error?.message);
    return { error: t("editor.errorGeneric") };
  }
  for (const profile of profiles ?? []) updateTag(`profile:${profile.slug}`);
  redirect("/app");
}
