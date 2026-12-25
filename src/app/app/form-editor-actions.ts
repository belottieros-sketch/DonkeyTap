"use server";

import { refresh as refreshRoute, updateTag } from "next/cache";
import { notFound, redirect } from "next/navigation";

import type { ActionState } from "@/components/editor/action-form";
import { canSeal, seal } from "@/lib/form-seal";
import { editorTranslator, requireProfile } from "@/lib/editor/context";
import {
  applyTexts,
  isFormKind,
  moveQuestion as moveInList,
  newFieldId,
  presetConfig,
  putQuestion,
  questionFromForm,
  readFormConfig,
  readNotifyEmail,
  removeQuestion,
} from "@/lib/editor/form-editor";
import { isLocale, type Locale } from "@/lib/i18n/config";
import type { FormConfig } from "@/lib/tiles/form";

/*
 * Icona Modulo nell'editor. Come in actions.ts ogni scrittura usa il client
 * con la sessione: i permessi li controllano le regole RLS e il database
 * ricontrolla la configurazione (public.is_valid_form_config).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function requireForm(profileId: string, tileId: string) {
  const ctx = await requireProfile(profileId, `/app/p/${profileId}/modulo/${tileId}`);
  if (!UUID.test(tileId)) notFound();
  const { data } = await ctx.supabase
    .from("tiles")
    .select("id, config")
    .eq("id", tileId)
    .eq("screen_id", ctx.profile.screenId)
    .eq("type", "form")
    .maybeSingle();
  if (!data) notFound();
  const config = readFormConfig(data.config);
  if (!config) notFound();
  const save = async (next: FormConfig) => {
    const { error } = await ctx.supabase.from("tiles").update({ config: next }).eq("id", tileId);
    if (!error) {
      updateTag(`profile:${ctx.profile.slug}`);
      refreshRoute();
    } else console.error("Modulo:", error.message);
    return !error;
  };
  return { ...ctx, config, save, formPath: `/app/p/${profileId}/modulo/${tileId}` };
}

/** Lingue della pagina, per i tipi pronti. */
async function pageLanguages(ctx: Awaited<ReturnType<typeof requireProfile>>): Promise<Locale[]> {
  const { data } = await ctx.supabase.from("profiles").select("languages").eq("id", ctx.profile.id).maybeSingle();
  const langs = ((data?.languages ?? []) as string[]).filter(isLocale);
  return langs.length ? langs : [isLocale(ctx.profile.defaultLanguage) ? ctx.profile.defaultLanguage : "es"];
}

export async function saveFormTexts(profileId: string, tileId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { profile, config, save } = await requireForm(profileId, tileId);
  const result = applyTexts(config, form, profile.defaultLanguage);
  if (!result.ok) return { error: t(`editor.form.${result.error}`) };
  return (await save(result.config)) ? { ok: t("editor.saved") } : { error: t("editor.errorGeneric") };
}

/** Cambia tipo: le domande tornano quelle di partenza del tipo (con conferma). */
export async function changeFormKind(profileId: string, tileId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const ctx = await requireForm(profileId, tileId);
  const kind = String(form.get("kind") ?? "");
  if (!isFormKind(kind)) return { error: t("editor.errorGeneric") };
  if (form.get("confirm") !== "on") return { error: t("editor.form.kindConfirm") };
  const next: FormConfig = { ...presetConfig(kind, await pageLanguages(ctx)), ...(ctx.config.intro ? { intro: ctx.config.intro } : {}), ...(ctx.config.thanks ? { thanks: ctx.config.thanks } : {}) };
  return (await ctx.save(next)) ? { ok: t("editor.saved") } : { error: t("editor.errorGeneric") };
}

export async function saveQuestion(profileId: string, tileId: string, fieldId: string | null, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { profile, config, save, formPath } = await requireForm(profileId, tileId);
  const previous = fieldId ? config.fields.find((f) => f.id === fieldId) ?? null : null;
  if (fieldId && !previous) return { error: t("editor.errorGeneric") };
  const result = questionFromForm(form, profile.defaultLanguage, previous, previous?.id ?? newFieldId(config));
  if (!result.ok) return { error: t(`editor.form.${result.error}`) };
  const next = putQuestion(config, result.field);
  if (!next.ok) return { error: t(`editor.form.${next.error}`) };
  if (!(await save(next.config))) return { error: t("editor.errorGeneric") };
  redirect(formPath);
}

export async function moveQuestion(profileId: string, tileId: string, fieldId: string, direction: "up" | "down"): Promise<void> {
  const { config, save } = await requireForm(profileId, tileId);
  await save(moveInList(config, fieldId, direction === "up" ? "up" : "down"));
}

export async function deleteQuestion(profileId: string, tileId: string, fieldId: string): Promise<void> {
  const { config, save, formPath } = await requireForm(profileId, tileId);
  await save(removeQuestion(config, fieldId));
  redirect(formPath);
}

/** Email di avviso della pagina (una per pagina, vale per tutti i suoi moduli). */
export async function saveNotifyEmail(profileId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}/richieste`);
  const result = readNotifyEmail(form);
  if (!result.ok) return { error: t(`editor.form.${result.error}`) };
  const { error } = await supabase.from("form_settings").upsert({
    profile_id: profile.id,
    notify_email: result.email,
    notify_sealed: result.email && canSeal() ? seal(result.email) : null,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    console.error("Email di avviso:", error.message);
    return { error: t("editor.errorGeneric") };
  }
  refreshRoute();
  return { ok: t("editor.saved") };
}

/** Letta, chiusa o di nuovo nuova. */
export async function setRequestStatus(profileId: string, requestId: string, status: "new" | "read" | "closed"): Promise<void> {
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}/richieste`);
  if (!UUID.test(requestId) || !["new", "read", "closed"].includes(status)) return;
  await supabase.from("form_submissions").update({ status }).eq("id", requestId).eq("profile_id", profile.id);
  refreshRoute();
}

export async function deleteRequest(profileId: string, requestId: string): Promise<void> {
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}/richieste`);
  if (!UUID.test(requestId)) return;
  await supabase.from("form_submissions").delete().eq("id", requestId).eq("profile_id", profile.id);
  refreshRoute();
}
