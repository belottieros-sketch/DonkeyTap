import { ExternalLink } from "lucide-react";

import { ActionForm } from "@/components/editor/action-form";
import { MenuArtGradients, MenuGlyph } from "@/components/phone-screen/menu-art";
import { textIn } from "@/lib/editor/context";
import type { Translator } from "@/lib/i18n/translator";
import { MENU_STYLES, type MenuStyle } from "@/lib/menu/menu-data";

import { applyMenuPreset, removeMenuLink, saveMenuLink, saveMenuStyle } from "../../../../menu-actions";
import type { MenuPreset } from "./context";

/*
 * Parti del menù nell'editor (T4, R1): aspetto tra 4 stili, menù pronto per
 * tipo di locale e link al menù che il locale ha già online.
 */

type T = Translator;

const STYLE_ICON: Record<MenuStyle, string> = { elegant: "wine", icons: "pizza", cards: "dessert", grid: "seafood" };

export function MenuStylePicker({ profileId, tileId, style, t }: { profileId: string; tileId: string; style: MenuStyle; t: T }) {
  return (
    <section className="ed-card" aria-labelledby="menu-style">
      <h2 id="menu-style" className="font-semibold">{t("editor.menu.styleTitle")}</h2>
      <MenuArtGradients />
      <ActionForm action={saveMenuStyle.bind(null, profileId, tileId)} submitLabel={t("editor.save")} pendingLabel={t("editor.saving")} testId="menu-style-form">
        <fieldset className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
          <legend className="sr-only">{t("editor.menu.styleTitle")}</legend>
          {MENU_STYLES.map((key) => (
            <label key={key} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-line p-3 has-[:checked]:border-[var(--ed-accent,currentColor)] has-[:checked]:bg-[color-mix(in_srgb,currentColor_6%,transparent)]">
              <input type="radio" name="style" value={key} defaultChecked={key === style} className="mt-1 size-5" data-testid={`menu-style-${key}`} />
              <MenuGlyph icon={STYLE_ICON[key]} className="mt-0.5 size-6 flex-none" />
              <span className="flex min-w-0 flex-col">
                <span className="font-semibold">{t(`editor.menu.style.${key}`)}</span>
                <span className="ed-hint">{t(`editor.menu.style.${key}Hint`)}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </ActionForm>
    </section>
  );
}

export function MenuPresetPicker({
  profileId,
  tileId,
  presets,
  hasItems,
  locale,
  t,
}: {
  profileId: string;
  tileId: string;
  presets: MenuPreset[];
  hasItems: boolean;
  locale: string;
  t: T;
}) {
  if (!presets.length) return null;
  return (
    <section className="ed-card" aria-labelledby="menu-preset">
      <h2 id="menu-preset" className="font-semibold">{t("editor.menu.presetTitle")}</h2>
      <p className="ed-hint">{t("editor.menu.presetHint")}</p>
      <ActionForm action={applyMenuPreset.bind(null, profileId, tileId)} submitLabel={t("editor.menu.presetApply")} pendingLabel={t("editor.saving")} variant="soft" testId="menu-preset-form">
        <label className="ed-field">
          {t("editor.menu.presetLabel")}
          <select className="ed-input" name="preset" required defaultValue="" data-testid="menu-preset">
            <option value="" disabled>
              {t("editor.menu.presetPick")}
            </option>
            {presets.map((p) => (
              <option key={p.key} value={p.key}>
                {textIn(p.names, locale)}
              </option>
            ))}
          </select>
        </label>
        {hasItems ? (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="replace" className="size-5" data-testid="menu-preset-replace" />
            {t("editor.menu.presetReplace")}
          </label>
        ) : null}
      </ActionForm>
    </section>
  );
}

export function MenuOnline({ profileId, tileId, url, t }: { profileId: string; tileId: string; url: string | null; t: T }) {
  return (
    <section className="ed-card" aria-labelledby="menu-online">
      <h2 id="menu-online" className="font-semibold">{t("editor.menu.linkTitle")}</h2>
      {url ? (
        <>
          <p className="text-sm" data-testid="menu-link-active">
            {t("editor.menu.linkActive")}{" "}
            <a href={url} target="_blank" rel="noopener noreferrer" className="dt-break inline-flex items-center gap-1 font-semibold underline">
              {url}
              <ExternalLink aria-hidden="true" className="size-3.5" />
            </a>
          </p>
          <form action={removeMenuLink.bind(null, profileId, tileId)}>
            <button type="submit" className="ed-button w-full" data-variant="soft" data-testid="menu-link-remove">
              {t("editor.menu.linkRemove")}
            </button>
          </form>
        </>
      ) : (
        <>
          <p className="ed-hint">{t("editor.menu.linkHint")}</p>
          <ActionForm action={saveMenuLink.bind(null, profileId, tileId)} submitLabel={t("editor.menu.linkSave")} pendingLabel={t("editor.saving")} variant="soft" testId="menu-link-form">
            <label className="ed-field">
              {t("editor.menu.linkLabel")}
              <input className="ed-input" name="url" type="text" inputMode="url" autoComplete="url" required maxLength={500} placeholder="https://" data-testid="menu-link" />
            </label>
          </ActionForm>
        </>
      )}
    </section>
  );
}
