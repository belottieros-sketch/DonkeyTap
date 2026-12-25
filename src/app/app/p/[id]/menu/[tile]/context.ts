import { notFound } from "next/navigation";

import { requireProfile } from "@/lib/editor/context";
import type { MenuStyle } from "@/lib/menu/menu-data";
import type { AllergenName } from "@/lib/menu/sheet";

/*
 * Dati comuni alle pagine del menù nell'editor (T4): profilo, icona menu,
 * valuta dell'organizzazione, allergeni, sezioni e piatti letti con la RLS.
 */

export type EditorSection = { id: string; name: Record<string, string>; position: number; category: string | null };
export type MenuCategory = { key: string; icon: string; names: Record<string, string> };
export type MenuPreset = { key: string; names: Record<string, string> };
export type EditorItem = {
  id: string;
  section_id: string;
  name: Record<string, string>;
  description: Record<string, string>;
  price_cents: number | null;
  allergens: number[];
  available: boolean;
  photo_path: string | null;
  position: number;
};

export async function loadMenuEditor(id: string, tileId: string) {
  const ctx = await requireProfile(id, `/app/p/${id}/menu/${tileId}`);
  const { supabase, profile } = ctx;
  if (!/^[0-9a-f-]{36}$/.test(tileId)) notFound();
  const { data: tile } = await supabase
    .from("tiles")
    .select("id, label, config, menus(note, pdf_path, style)")
    .eq("id", tileId)
    .eq("screen_id", profile.screenId)
    .eq("type", "menu")
    .maybeSingle();
  if (!tile) notFound();
  const [{ data: org }, { data: allergens }, { data: sections }, { data: items }, { data: categories }, { data: presets }] = await Promise.all([
    supabase.from("organizations").select("currency").eq("id", profile.organizationId).maybeSingle(),
    supabase.from("allergens").select("number, key, names").order("number"),
    supabase.from("menu_sections").select("id, name, position, category").eq("tile_id", tileId).order("position").order("created_at"),
    supabase
      .from("menu_items")
      .select("id, section_id, name, description, price_cents, allergens, available, photo_path, position, menu_sections!inner(tile_id)")
      .eq("menu_sections.tile_id", tileId)
      .order("position")
      .order("created_at"),
    supabase.from("menu_categories").select("key, icon, names").order("position"),
    supabase.from("menu_presets").select("key, names").order("position"),
  ]);
  const menu = (Array.isArray(tile.menus) ? tile.menus[0] : tile.menus) as {
    note: Record<string, string>;
    pdf_path: string | null;
    style: MenuStyle;
  } | null;
  const config = (tile.config ?? {}) as { url?: unknown };
  return {
    ...ctx,
    tile: { id: tile.id as string, label: tile.label as Record<string, string> },
    menu: { note: menu?.note ?? {}, pdfPath: menu?.pdf_path ?? null, style: menu?.style ?? "icons" },
    /** Menù già online del locale: l'icona apre questo link (config.url). */
    onlineUrl: typeof config.url === "string" ? config.url : null,
    categories: (categories ?? []) as MenuCategory[],
    presets: (presets ?? []) as MenuPreset[],
    currency: (org?.currency as string | undefined) ?? "EUR",
    allergens: (allergens ?? []) as AllergenName[],
    sections: (sections ?? []) as EditorSection[],
    items: (items ?? []) as EditorItem[],
  };
}
