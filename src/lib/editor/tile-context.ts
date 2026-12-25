import "server-only";

import type { createSessionClient } from "@/lib/supabase/server-client";

import type { EditorProfile } from "./context";
import { textIn } from "./context";

type Supabase = Awaited<ReturnType<typeof createSessionClient>>;

export type TileEditorContext = {
  folders: { id: string; label: string }[];
  scheduling: boolean;
  timeZone: string;
  pinned: Set<string>;
};

/**
 * Dati per le opzioni T7 del modulo di un'icona: cartelle della schermata,
 * modulo Icone programmate (L5), fuso dell'organizzazione e icone col codice.
 */
export async function tileEditorContext(supabase: Supabase, profile: EditorProfile): Promise<TileEditorContext> {
  const [{ data: folders }, { data: scheduling }, { data: org }, { data: pins }] = await Promise.all([
    supabase.from("tiles").select("id, label").eq("screen_id", profile.screenId).eq("type", "folder").order("position"),
    supabase.rpc("profile_has_module", { target_profile: profile.id, module: "scheduled_tiles" }),
    supabase.from("organizations").select("timezone").eq("id", profile.organizationId).maybeSingle(),
    supabase.rpc("profile_tile_pins", { p_profile: profile.id }),
  ]);
  return {
    folders: (folders ?? []).map((f) => ({ id: f.id, label: textIn(f.label, profile.defaultLanguage) })),
    scheduling: scheduling === true,
    timeZone: org?.timezone ?? "Atlantic/Canary",
    pinned: new Set(((pins ?? []) as unknown as string[]).map(String)),
  };
}
