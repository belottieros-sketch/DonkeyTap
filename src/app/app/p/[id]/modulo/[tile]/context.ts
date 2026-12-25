import { notFound } from "next/navigation";

import { requireProfile } from "@/lib/editor/context";
import { readFormConfig } from "@/lib/editor/form-editor";

/** Dati comuni alle pagine dell'icona Modulo, letti con la RLS. */
export async function loadFormEditor(id: string, tileId: string) {
  const ctx = await requireProfile(id, `/app/p/${id}/modulo/${tileId}`);
  if (!/^[0-9a-f-]{36}$/.test(tileId)) notFound();
  const { data: tile } = await ctx.supabase
    .from("tiles")
    .select("id, label, config")
    .eq("id", tileId)
    .eq("screen_id", ctx.profile.screenId)
    .eq("type", "form")
    .maybeSingle();
  if (!tile) notFound();
  const config = readFormConfig(tile.config);
  if (!config) notFound();
  return { ...ctx, tile: { id: tile.id as string, label: (tile.label ?? {}) as Record<string, string> }, config, base: `/app/p/${id}/modulo/${tileId}` };
}
