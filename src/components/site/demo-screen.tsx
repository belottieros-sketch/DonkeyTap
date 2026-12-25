"use client";

import { createTranslator } from "next-intl";
import { useMemo } from "react";

import { PanelScreen, PhoneScreen, type Ctx } from "@/components/phone-screen/phone-screen";
import type { Locale } from "@/lib/i18n/config";
import type { Messages, Translator } from "@/lib/i18n/translator";
import { CHECK_KEYS, type OwnerPanel } from "@/lib/owner";
import { DEMO_SCREENS, type DemoKey } from "@/lib/site/demo-screens";

type PanelTile = Parameters<typeof PanelScreen>[0]["tile"];

/**
 * Tasto del titolare al centro della barra (T6.1), con un pannello d'esempio:
 * le voci portano all'avviso «esempio» come gli altri collegamenti finti.
 */
function demoOwner(data: Ctx["data"], locale: Locale): OwnerPanel {
  const done = new Set(["logo", "tagline", "tiles", "bar", "published", "qr"]);
  return {
    id: "esempio",
    name: data.profile.name,
    // Le iniziali come nel riquadro in alto, nella lingua di chi guarda.
    default_language: data.profile.name[locale] ? locale : data.profile.defaultLanguage,
    logo: null,
    status: "published",
    checklist: CHECK_KEYS.map((key) => ({ key, done: done.has(key) })),
    week: { scan: 128, taps: 342 },
  };
}

/**
 * Schermata del telefono del sito (caricata a parte da demo-phone.tsx): la
 * stessa delle pagine vere, con esempi inventati; una scheda se è aperta.
 */
export function DemoScreen({
  current,
  panel,
  locale,
  messages,
}: {
  current: DemoKey;
  panel: string | null;
  locale: Locale;
  messages: Pick<Messages, "screen" | "wifi" | "owner" | "report" | "status">;
}) {
  const t = useMemo(() => createTranslator({ locale, messages: messages as Messages }) as unknown as Translator, [locale, messages]);
  const data = DEMO_SCREENS[current];
  const ctx: Ctx = { data, locale, t, basePath: `#esempio-${current}`, query: "", heading: "h2", demoOwner: demoOwner(data, locale) };
  const tile = panel
    ? (data.tiles.find((c) => c.id === panel && c.action.kind !== "external" && c.action.kind !== "file") as PanelTile | undefined)
    : undefined;
  return tile ? <PanelScreen {...ctx} tile={tile} /> : <PhoneScreen {...ctx} />;
}
