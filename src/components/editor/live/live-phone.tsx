"use client";

import { createTranslator } from "next-intl";
import { usePathname } from "next/navigation";
import { useMemo, useSyncExternalStore } from "react";

import { PanelScreen, PhoneScreen, type OkScreen } from "@/components/phone-screen/phone-screen";
import { applyDraft, type LookOptions, type ServiceDisplay } from "@/lib/editor/draft";
import type { Locale } from "@/lib/i18n/config";
import type { Messages, Translator } from "@/lib/i18n/translator";

import { useLiveDraft } from "./live-context";

// Il telefono si disegna solo da 1024 px (stessa soglia del CSS .ed-live-aside):
// sui telefoni non si spende nulla.
const WIDE = "(min-width: 64rem)";
function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * Telefono accanto ai moduli sugli schermi da 1024 px in su: la stessa
 * schermata pubblica, disegnata nel browser con i campi non ancora salvati.
 * Solo da guardare (inert): i tocchi non portano fuori dall'editor.
 */
export function LivePhone({
  profileId,
  base,
  locale,
  messages,
  look,
  services,
  labels,
}: {
  profileId: string;
  base: OkScreen;
  locale: Locale;
  messages: Pick<Messages, "screen" | "wifi">;
  look: LookOptions;
  services: ServiceDisplay[];
  labels: { title: string; hint: string };
}) {
  const pathname = usePathname();
  const draft = useLiveDraft();
  // Disegnata solo nel browser: l'ora (aperto/chiuso) è quella di chi guarda.
  const wide = useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => false);
  const t = useMemo(
    () => createTranslator({ locale, messages: messages as Messages }) as unknown as Translator,
    [locale, messages],
  );

  const result = useMemo(
    () =>
      draft
        ? applyDraft(base, draft.source, draft.form, { lang: base.profile.defaultLanguage, look, services })
        : { screen: base, panelTile: null },
    [draft, base, look, services],
  );

  if (!wide || pathname.endsWith("/anteprima") || pathname.includes("/anteprima/")) return null;

  const ctx = { data: result.screen, locale, t, basePath: `/app/p/${profileId}/anteprima`, query: "" };
  return (
    <aside className="ed-live-aside" aria-label={labels.title} data-testid="live-phone">
      <p className="text-sm font-semibold">{labels.title}</p>
      <p className="ed-hint">{labels.hint}</p>
      <div className="ed-live-frame" data-phone-frame inert>
        <div className="ed-live-scroll">
          {result.panelTile ? (
            <PanelScreen {...ctx} tile={result.panelTile as Parameters<typeof PanelScreen>[0]["tile"]} />
          ) : (
            <PhoneScreen {...ctx} />
          )}
        </div>
      </div>
    </aside>
  );
}
