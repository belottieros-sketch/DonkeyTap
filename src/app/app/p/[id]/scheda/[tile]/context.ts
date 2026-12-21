import { notFound } from "next/navigation";

import { requireProfile } from "@/lib/editor/context";
import { blocksSchema, type Block } from "@/lib/tiles/blocks";

/** Dati comuni alle pagine dei blocchi di una scheda (T5, C1), letti con la RLS. */
export async function loadPanelEditor(id: string, tileId: string) {
  const ctx = await requireProfile(id, `/app/p/${id}/scheda/${tileId}`);
  if (!/^[0-9a-f-]{36}$/.test(tileId)) notFound();
  const { data: tile } = await ctx.supabase
    .from("tiles")
    .select("id, label, config")
    .eq("id", tileId)
    .eq("screen_id", ctx.profile.screenId)
    .eq("type", "panel")
    .maybeSingle();
  if (!tile) notFound();
  const parsed = blocksSchema.safeParse((tile.config as Record<string, unknown> | null)?.blocks);
  const blocks: Block[] = parsed.success ? parsed.data : [];
  return { ...ctx, tile, blocks, base: `/app/p/${id}/scheda/${tileId}` };
}
