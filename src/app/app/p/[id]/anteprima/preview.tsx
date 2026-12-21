import Link from "next/link";

import { renderScreen } from "@/components/phone-screen/screen-route";
import { editorTranslator, requireProfile } from "@/lib/editor/context";
import { parsePublicMenu } from "@/lib/menu/menu-data";
import { parsePublicScreen } from "@/lib/public-screen";

/** Anteprima dell'editor: la stessa schermata pubblica, anche in bozza (solo per i membri). */
export async function Preview({
  id,
  tileId,
  query,
}: {
  id: string;
  tileId?: string;
  query: Record<string, string | string[] | undefined>;
}) {
  const [{ supabase, profile }, { t }] = await Promise.all([requireProfile(id, `/app/p/${id}/anteprima`), editorTranslator()]);
  const { data } = await supabase.rpc("get_preview_screen", { p_profile: profile.id });
  // Una scheda nascosta (es. quelle pronte della guida, C1) non è nella
  // schermata, ma il titolare deve poterla vedere prima di mostrarla.
  const hiddenTile = tileId ? await loadHiddenTile(supabase, data, tileId) : null;
  if (hiddenTile) (data as { tiles: unknown[] }).tiles.push(hiddenTile);
  const screen = parsePublicScreen(data);
  const status = profile.status === "published" ? t("editor.statusPublished") : t("editor.statusDraft");
  return (
    <>
      <div className="sticky top-14 z-20 flex items-center justify-between gap-2 bg-foreground px-4 py-2 text-sm text-background" data-testid="preview-banner">
        <span className="font-semibold">
          {t("editor.preview.banner")} · {status}
        </span>
        <Link href={`/app/p/${profile.id}`} className="flex min-h-11 items-center font-semibold underline">
          {t("editor.preview.backToEditor")}
        </Link>
      </div>
      {hiddenTile ? (
        <p className="bg-amber-100 px-4 py-2 text-sm text-amber-950" data-testid="preview-hidden">
          {t("editor.preview.hiddenTile")}
        </p>
      ) : null}
      {await renderScreen(screen, {
        tileId,
        query,
        basePath: `/app/p/${profile.id}/anteprima`,
        loadMenu: async (tile) =>
          parsePublicMenu((await supabase.rpc("get_preview_menu", { p_profile: profile.id, p_tile: tile })).data),
      })}
    </>
  );
}

type Client = Awaited<ReturnType<typeof requireProfile>>["supabase"];

/** La scheda nascosta della stessa schermata, nella forma di get_preview_screen. */
async function loadHiddenTile(supabase: Client, data: unknown, tileId: string) {
  const payload = data as { screen?: { id?: string }; tiles?: { id: string }[] } | null;
  const screenId = payload?.screen?.id;
  if (!screenId || !Array.isArray(payload?.tiles) || payload.tiles.some((tile) => tile.id === tileId)) return null;
  if (!/^[0-9a-f-]{36}$/.test(tileId)) return null;
  const { data: tile } = await supabase
    .from("tiles")
    .select("id, type, label, icon, color, config, in_action_bar")
    .eq("id", tileId)
    .eq("screen_id", screenId)
    .eq("visible", false)
    .maybeSingle();
  return tile ? { ...tile, service: null } : null;
}
