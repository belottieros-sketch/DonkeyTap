"use server";

import { refresh as refreshRoute, updateTag } from "next/cache";
import { notFound, redirect } from "next/navigation";

import type { ActionState } from "@/components/editor/action-form";
import { blockFromForm, moveBlock as moveInList, putBlock, withBlocks } from "@/lib/editor/blocks";
import { editorTranslator, requireProfile } from "@/lib/editor/context";
import { BLOCK_TYPES, blocksSchema, type Block, type BlockType } from "@/lib/tiles/blocks";

/*
 * Blocchi delle schede (T5, C1). Come in actions.ts, ogni scrittura usa il
 * client con la sessione: i permessi li controllano le regole RLS di tiles
 * e il database ricontrolla i blocchi (public.is_valid_tile_config).
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function failed(message: string, detail?: string): ActionState {
  if (detail) console.error("Blocchi:", detail);
  return { error: message };
}

/** Profilo e scheda (icona panel) della sua schermata, con i blocchi salvati; altrimenti 404. */
async function requirePanel(profileId: string, tileId: string) {
  const ctx = await requireProfile(profileId, `/app/p/${profileId}/scheda/${tileId}`);
  if (!UUID.test(tileId)) notFound();
  const { data } = await ctx.supabase
    .from("tiles")
    .select("id, config")
    .eq("id", tileId)
    .eq("screen_id", ctx.profile.screenId)
    .eq("type", "panel")
    .maybeSingle();
  if (!data) notFound();
  const config = (data.config ?? {}) as Record<string, unknown>;
  const parsed = blocksSchema.safeParse(config.blocks);
  const blocks: Block[] = parsed.success ? parsed.data : [];
  const save = (next: Block[]) => ctx.supabase.from("tiles").update({ config: withBlocks(config, next) }).eq("id", tileId);
  const done = () => {
    updateTag(`profile:${ctx.profile.slug}`);
    refreshRoute();
  };
  return { ...ctx, blocks, save, done, panelPath: `/app/p/${profileId}/scheda/${tileId}` };
}

export async function saveBlock(
  profileId: string,
  tileId: string,
  index: number | null,
  type: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { t } = await editorTranslator();
  if (!(BLOCK_TYPES as readonly string[]).includes(type)) return { error: t("editor.errorGeneric") };
  const { profile, blocks, save, done, panelPath } = await requirePanel(profileId, tileId);
  const result = blockFromForm(type as BlockType, form, profile.defaultLanguage);
  if (!result.ok) return { error: t(`editor.blocks.${result.error}` as "editor.blocks.errTitle") };
  // Il blocco in quella posizione deve essere ancora dello stesso tipo (scheda cambiata nel frattempo).
  if (index !== null && blocks[index]?.type !== type) return { error: t("editor.blocks.errChanged") };
  const next = putBlock(blocks, index, result.block, profile.defaultLanguage);
  if (!next) return { error: t("editor.blocks.errFull") };
  const { error } = await save(next);
  if (error) return failed(t("editor.errorGeneric"), error.message);
  done();
  redirect(panelPath);
}

export async function moveBlock(profileId: string, tileId: string, index: number, direction: "up" | "down") {
  const { blocks, save, done } = await requirePanel(profileId, tileId);
  const next = moveInList(blocks, index, direction);
  if (next !== blocks) {
    const { error } = await save(next);
    if (error) console.error("Blocchi:", error.message);
  }
  done();
}

export async function deleteBlock(profileId: string, tileId: string, index: number) {
  const { blocks, save, done, panelPath } = await requirePanel(profileId, tileId);
  if (index >= 0 && index < blocks.length) {
    const { error } = await save(blocks.filter((_, i) => i !== index));
    if (error) console.error("Blocchi:", error.message);
  }
  done();
  redirect(panelPath);
}
