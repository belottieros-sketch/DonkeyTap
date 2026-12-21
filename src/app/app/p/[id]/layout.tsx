import { Suspense } from "react";

import { LiveProvider } from "@/components/editor/live/live-context";
import { LivePhone } from "@/components/editor/live/live-phone";
import { editorTranslator, requireProfile } from "@/lib/editor/context";
import type { ServiceDisplay } from "@/lib/editor/draft";
import { loadMessages } from "@/lib/i18n/translator";
import { parsePublicScreen } from "@/lib/screen-data";
import type { TileShape } from "@/lib/theme/screen-theme";

/**
 * Pagine di un profilo nell'editor. Da 1024 px in su: modulo a sinistra e, a
 * destra, il telefono con l'anteprima dal vivo (docs/PIANO-WEB.md). Sotto
 * quella larghezza il telefono non si vede: resta il link Anteprima.
 */
export default function ProfileLayout({ children, params }: LayoutProps<"/app/p/[id]">) {
  return (
    <LiveProvider>
      <div className="ed-live">
        <div className="min-w-0">{children}</div>
        <Suspense fallback={null}>
          <LiveAside params={params} />
        </Suspense>
      </div>
    </LiveProvider>
  );
}

async function LiveAside({ params }: { params: LayoutProps<"/app/p/[id]">["params"] }) {
  const { id } = await params;
  const [{ supabase, profile }, { t }] = await Promise.all([requireProfile(id, `/app/p/${id}`), editorTranslator()]);
  const [preview, backgrounds, themes, services, messages] = await Promise.all([
    supabase.rpc("get_preview_screen", { p_profile: profile.id }),
    supabase.from("backgrounds").select("key, image, tone").eq("active", true),
    supabase.from("themes").select("key, accent, tile_shape").eq("active", true),
    supabase.from("link_services").select("key, name, icon, icon_dark, background, night, scale, url_template").eq("active", true),
    loadMessages(profile.defaultLanguage),
  ]);
  const screen = parsePublicScreen(preview.data);
  if (screen.status !== "ok") return null;

  return (
    <LivePhone
      profileId={profile.id}
      base={screen}
      locale={profile.defaultLanguage}
      messages={{ screen: messages.screen, wifi: messages.wifi }}
      look={{
        backgrounds: (backgrounds.data ?? []).map((b) => ({ key: b.key, image: b.image, tone: b.tone as "light" | "dark" })),
        themes: (themes.data ?? []).map((th) => ({ key: th.key, accent: th.accent, tileShape: th.tile_shape as TileShape })),
      }}
      services={(services.data ?? []) as ServiceDisplay[]}
      labels={{ title: t("editor.live.title"), hint: t("editor.live.hint") }}
    />
  );
}
