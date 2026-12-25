"use server";

import { refresh as refreshRoute, updateTag } from "next/cache";
import { notFound, redirect } from "next/navigation";

import type { ActionState } from "@/components/editor/action-form";
import { editorTranslator, requireProfile } from "@/lib/editor/context";
import { mergeLocalized, reorder } from "@/lib/editor/tiles";
import { MENU_STYLES, type MenuStyle } from "@/lib/menu/menu-data";
import { isValidMenuInput, LIMITS, parsePrice, type MenuInput } from "@/lib/menu/sheet";
import { isAllowedHttpsUrl } from "@/lib/tiles/links";

/*
 * Azioni del menù (T4, R1–R4). Come in actions.ts, ogni scrittura usa il
 * client con la sessione: i permessi li controllano le regole RLS di
 * menus, menu_sections e menu_items. I testi si salvano nella lingua
 * predefinita del profilo; le altre lingue arrivano dal foglio.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const text = (form: FormData, name: string) => String(form.get(name) ?? "").replace(/\r\n/g, "\n").trim();

function failed(message: string, detail?: string): ActionState {
  if (detail) console.error("Menù:", detail);
  return { error: message };
}

/** Profilo e icona menu della sua schermata; altrimenti 404. */
async function requireMenu(profileId: string, tileId: string) {
  const ctx = await requireProfile(profileId, `/app/p/${profileId}/menu/${tileId}`);
  if (!UUID.test(tileId)) notFound();
  const { data } = await ctx.supabase
    .from("tiles")
    .select("id")
    .eq("id", tileId)
    .eq("screen_id", ctx.profile.screenId)
    .eq("type", "menu")
    .maybeSingle();
  if (!data) notFound();
  const done = () => {
    updateTag(`profile:${ctx.profile.slug}`);
    refreshRoute();
  };
  return { ...ctx, menuPath: `/app/p/${profileId}/menu/${tileId}`, done };
}

// ---------------------------------------------------------------------------
// Foglio (Excel o CSV): sostituisce tutto il menù dopo la conferma
// ---------------------------------------------------------------------------

export async function importMenu(profileId: string, tileId: string, menu: MenuInput): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, done } = await requireMenu(profileId, tileId);
  if (!isValidMenuInput(menu)) return { error: t("editor.menu.importInvalid") };
  const { data, error } = await supabase.rpc("replace_menu", { p_tile: tileId, p_menu: menu });
  if (error) return failed(t("editor.errorGeneric"), error.message);
  done();
  return { ok: t("editor.menu.imported", { count: data ?? 0 }) };
}

// ---------------------------------------------------------------------------
// Aspetto, menù pronto, menù già online
// ---------------------------------------------------------------------------

export async function saveMenuStyle(profileId: string, tileId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, done } = await requireMenu(profileId, tileId);
  const style = text(form, "style");
  if (!(MENU_STYLES as readonly string[]).includes(style)) return { error: t("editor.errorGeneric") };
  const { error } = await supabase.from("menus").update({ style: style as MenuStyle }).eq("tile_id", tileId);
  if (error) return failed(t("editor.errorGeneric"), error.message);
  done();
  return { ok: t("editor.saved") };
}

/** Riempie il menù da un modello (apply_menu_preset): sostituisce sezioni e piatti. */
export async function applyMenuPreset(profileId: string, tileId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, done } = await requireMenu(profileId, tileId);
  const preset = text(form, "preset");
  if (!/^[a-z_]{2,30}$/.test(preset)) return { error: t("editor.menu.presetPick") };
  const { count } = await supabase
    .from("menu_items")
    .select("id, menu_sections!inner(tile_id)", { count: "exact", head: true })
    .eq("menu_sections.tile_id", tileId);
  if ((count ?? 0) > 0 && form.get("replace") !== "on") return { error: t("editor.menu.presetConfirm") };
  const { data, error } = await supabase.rpc("apply_menu_preset", { p_tile: tileId, p_preset: preset });
  if (error) return failed(t("editor.errorGeneric"), error.message);
  done();
  return { ok: t("editor.menu.presetApplied", { count: data ?? 0 }) };
}

/** Link al menù che il locale ha già online: l'icona apre quello. */
export async function saveMenuLink(profileId: string, tileId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, done } = await requireMenu(profileId, tileId);
  let url = text(form, "url");
  if (url && !/^[a-z]+:/i.test(url)) url = `https://${url}`;
  if (url.length > 500 || !isAllowedHttpsUrl(url)) return { error: t("editor.menu.linkError") };
  const { error } = await supabase.from("tiles").update({ config: { url } }).eq("id", tileId);
  if (error) return failed(t("editor.errorGeneric"), error.message);
  done();
  return { ok: t("editor.saved") };
}

export async function removeMenuLink(profileId: string, tileId: string) {
  const { supabase, done } = await requireMenu(profileId, tileId);
  const { error } = await supabase.from("tiles").update({ config: {} }).eq("id", tileId);
  if (error) console.error("Menù:", error.message);
  done();
}

// ---------------------------------------------------------------------------
// Sezioni
// ---------------------------------------------------------------------------

async function orderedSections(supabase: Awaited<ReturnType<typeof requireMenu>>["supabase"], tileId: string) {
  const { data } = await supabase
    .from("menu_sections")
    .select("id, name, position")
    .eq("tile_id", tileId)
    .order("position")
    .order("created_at");
  return data ?? [];
}

export async function saveSection(
  profileId: string,
  tileId: string,
  sectionId: string | null,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile, menuPath, done } = await requireMenu(profileId, tileId);
  const name = text(form, "name");
  if (name.length < 1 || Array.from(name).length > LIMITS.section) return { error: t("editor.menu.errSection") };
  const lang = profile.defaultLanguage;
  const sections = await orderedSections(supabase, tileId);
  // Categoria: vuota = indovinata dal nome; altrimenti una chiave di menu_categories (lo controlla il database).
  const rawCategory = text(form, "category");
  const category = rawCategory === "" ? null : /^[a-z_]{2,20}$/.test(rawCategory) ? rawCategory : undefined;

  let error;
  if (sectionId) {
    const current = sections.find((s) => s.id === sectionId);
    if (!current) return { error: t("editor.errorGeneric") };
    ({ error } = await supabase
      .from("menu_sections")
      .update({ name: mergeLocalized(current.name, lang, name), ...(category !== undefined && form.has("category") ? { category } : {}) })
      .eq("id", sectionId));
  } else {
    const last = sections.at(-1)?.position ?? 0;
    ({ error } = await supabase.from("menu_sections").insert({ tile_id: tileId, name: { [lang]: name }, position: last + 10 }));
  }
  if (error) {
    if (/sezioni/i.test(error.message)) return { error: t("editor.menu.errTooMany") };
    return failed(t("editor.errorGeneric"), error.message);
  }
  done();
  if (sectionId) redirect(menuPath);
  return { ok: t("editor.saved") };
}

export async function moveSection(profileId: string, tileId: string, sectionId: string, direction: "up" | "down") {
  const { supabase, done } = await requireMenu(profileId, tileId);
  const ordered = reorder(await orderedSections(supabase, tileId), sectionId, direction);
  await Promise.all(
    ordered.map((s, index) =>
      s.position === (index + 1) * 10 ? null : supabase.from("menu_sections").update({ position: (index + 1) * 10 }).eq("id", s.id),
    ),
  );
  done();
}

export async function deleteSection(profileId: string, tileId: string, sectionId: string) {
  const { supabase, menuPath, done } = await requireMenu(profileId, tileId);
  const { data: items } = await supabase.from("menu_items").select("photo_path").eq("section_id", sectionId);
  const { error } = await supabase.from("menu_sections").delete().eq("id", sectionId).eq("tile_id", tileId);
  if (!error) {
    const photos = (items ?? []).map((i) => i.photo_path).filter((p): p is string => !!p);
    if (photos.length) await supabase.storage.from("menu-photos").remove(photos);
  }
  done();
  redirect(menuPath);
}

// ---------------------------------------------------------------------------
// Piatti
// ---------------------------------------------------------------------------

async function sectionOf(supabase: Awaited<ReturnType<typeof requireMenu>>["supabase"], tileId: string, sectionId: string) {
  if (!UUID.test(sectionId)) return null;
  const { data } = await supabase.from("menu_sections").select("id").eq("id", sectionId).eq("tile_id", tileId).maybeSingle();
  return data;
}

async function itemOf(supabase: Awaited<ReturnType<typeof requireMenu>>["supabase"], tileId: string, itemId: string) {
  if (!UUID.test(itemId)) return null;
  const { data } = await supabase
    .from("menu_items")
    .select("id, section_id, name, description, position, photo_path, menu_sections!inner(tile_id)")
    .eq("id", itemId)
    .eq("menu_sections.tile_id", tileId)
    .maybeSingle();
  return data;
}

export async function saveItem(
  profileId: string,
  tileId: string,
  itemId: string | null,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile, menuPath, done } = await requireMenu(profileId, tileId);
  const lang = profile.defaultLanguage;

  const section = await sectionOf(supabase, tileId, text(form, "section"));
  if (!section) return { error: t("editor.menu.errSection") };
  const name = text(form, "name");
  if (name.length < 1 || Array.from(name).length > LIMITS.name) return { error: t("editor.menu.errName") };
  const description = text(form, "description");
  if (Array.from(description).length > LIMITS.description) return { error: t("editor.menu.errDescription") };
  const price = parsePrice(text(form, "price"));
  if (Number.isNaN(price)) return { error: t("editor.menu.errPrice") };
  const allergens = form
    .getAll("allergens")
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 14);
  const fields = {
    section_id: section.id,
    price_cents: price,
    allergens: [...new Set(allergens)].sort((a, b) => a - b),
    available: form.get("available") === "on",
  };

  // Posizione in fondo alla sezione quando il piatto è nuovo o cambia sezione.
  const lastIn = async () => {
    const { data } = await supabase
      .from("menu_items")
      .select("position")
      .eq("section_id", section.id)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    return (data?.position ?? 0) + 10;
  };

  let error;
  if (itemId) {
    const current = await itemOf(supabase, tileId, itemId);
    if (!current) return { error: t("editor.errorGeneric") };
    ({ error } = await supabase
      .from("menu_items")
      .update({
        ...fields,
        name: mergeLocalized(current.name, lang, name),
        description: mergeLocalized(current.description, lang, description),
        ...(current.section_id === section.id ? {} : { position: await lastIn() }),
      })
      .eq("id", itemId));
  } else {
    ({ error } = await supabase.from("menu_items").insert({
      ...fields,
      name: { [lang]: name },
      description: description ? { [lang]: description } : {},
      position: await lastIn(),
    }));
  }
  if (error) {
    if (/piatti/i.test(error.message)) return { error: t("editor.menu.errTooMany") };
    return failed(t("editor.errorGeneric"), error.message);
  }
  done();
  redirect(`${menuPath}#s-${section.id}`);
}

/** Esaurito / di nuovo disponibile, con un tocco dall'elenco. */
export async function setItemAvailable(profileId: string, tileId: string, itemId: string, available: boolean) {
  const { supabase, done } = await requireMenu(profileId, tileId);
  if (!(await itemOf(supabase, tileId, itemId))) return;
  await supabase.from("menu_items").update({ available }).eq("id", itemId);
  done();
}

export async function moveItem(profileId: string, tileId: string, itemId: string, direction: "up" | "down") {
  const { supabase, done } = await requireMenu(profileId, tileId);
  const item = await itemOf(supabase, tileId, itemId);
  if (!item) return;
  const { data } = await supabase
    .from("menu_items")
    .select("id, position")
    .eq("section_id", item.section_id)
    .order("position")
    .order("created_at");
  const ordered = reorder(data ?? [], itemId, direction);
  await Promise.all(
    ordered.map((i, index) =>
      i.position === (index + 1) * 10 ? null : supabase.from("menu_items").update({ position: (index + 1) * 10 }).eq("id", i.id),
    ),
  );
  done();
}

export async function deleteItem(profileId: string, tileId: string, itemId: string) {
  const { supabase, menuPath, done } = await requireMenu(profileId, tileId);
  const item = await itemOf(supabase, tileId, itemId);
  if (item) {
    const { error } = await supabase.from("menu_items").delete().eq("id", itemId);
    if (!error && item.photo_path) await supabase.storage.from("menu-photos").remove([item.photo_path]);
  }
  done();
  redirect(menuPath);
}

/** Dopo il caricamento dal browser nello Storage: salva la foto del piatto. */
export async function setItemPhoto(profileId: string, tileId: string, itemId: string, path: string | null): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile, done } = await requireMenu(profileId, tileId);
  if (path !== null && !new RegExp(`^${profile.id}/dish-[a-z0-9]{6,20}\\.(webp|png|jpg)$`).test(path)) {
    return { error: t("editor.menu.photoError") };
  }
  const item = await itemOf(supabase, tileId, itemId);
  if (!item) return { error: t("editor.errorGeneric") };
  const { error } = await supabase.from("menu_items").update({ photo_path: path }).eq("id", itemId);
  if (error) return failed(t("editor.menu.photoError"), error.message);
  if (item.photo_path && item.photo_path !== path) await supabase.storage.from("menu-photos").remove([item.photo_path]);
  done();
  return { ok: t("editor.menu.photoSaved") };
}

// ---------------------------------------------------------------------------
// PDF (R2) e nota
// ---------------------------------------------------------------------------

export async function setMenuPdf(profileId: string, tileId: string, path: string | null): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile, done } = await requireMenu(profileId, tileId);
  if (path !== null && !new RegExp(`^${profile.id}/menu-[a-z0-9]{6,20}\\.pdf$`).test(path)) {
    return { error: t("editor.menu.pdfError") };
  }
  const { data: current } = await supabase.from("menus").select("pdf_path").eq("tile_id", tileId).maybeSingle();
  const { error } = await supabase.from("menus").update({ pdf_path: path }).eq("tile_id", tileId);
  if (error) return failed(t("editor.menu.pdfError"), error.message);
  if (current?.pdf_path && current.pdf_path !== path) await supabase.storage.from("menu-files").remove([current.pdf_path]);
  done();
  return { ok: t("editor.menu.pdfSaved") };
}

export async function saveMenuNote(profileId: string, tileId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile, done } = await requireMenu(profileId, tileId);
  const note = text(form, "note");
  if (Array.from(note).length > 500) return { error: t("editor.menu.errNote") };
  const { data: current } = await supabase.from("menus").select("note").eq("tile_id", tileId).maybeSingle();
  const { error } = await supabase
    .from("menus")
    .update({ note: mergeLocalized(current?.note ?? {}, profile.defaultLanguage, note) })
    .eq("tile_id", tileId);
  if (error) return failed(t("editor.errorGeneric"), error.message);
  done();
  return { ok: t("editor.saved") };
}
