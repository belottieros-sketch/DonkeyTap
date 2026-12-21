import { ActionForm } from "@/components/editor/action-form";
import { DraftSourceArea } from "@/components/editor/live/live-context";
import { TILE_ICONS, TileGradients, TileIcon } from "@/components/phone-screen/tile-icon";
import type { EditorProfile } from "@/lib/editor/context";
import type { TileKind } from "@/lib/editor/tiles";
import { DEFAULT_ICON } from "@/lib/editor/tiles";
import type { Translator } from "@/lib/i18n/translator";
import { MAX_PANEL_BUTTONS } from "@/lib/tiles/links";

import { saveTile } from "../../../actions";

export type TileValues = {
  label: string;
  icon: string;
  service?: string | null;
  config: Record<string, unknown>;
  inActionBar: boolean;
};

type Service = { key: string; name: string; service_group: string };

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Modulo di un'icona per tipo; gli stessi controlli li rifà il server e il database. */
export function TileForm({
  profile,
  tileId,
  kind,
  values,
  services,
  t,
}: {
  profile: EditorProfile;
  tileId: string | null;
  kind: TileKind;
  values: TileValues;
  services: Service[];
  t: Translator;
}) {
  const lang = profile.defaultLanguage;
  const c = values.config;
  const body = (c.body ?? {}) as Record<string, string>;
  const buttons = (Array.isArray(c.buttons) ? c.buttons : []) as { label: Record<string, string>; href: string }[];
  const icon = values.icon || DEFAULT_ICON[kind];
  const showIconPicker = kind !== "service" && kind !== "whatsapp";

  return (
    <DraftSourceArea source={{ mode: "tile", kind, tileId }}>
    <ActionForm
      action={saveTile.bind(null, profile.id, tileId, kind)}
      submitLabel={t("editor.save")}
      pendingLabel={t("editor.saving")}
      testId="tile-form"
    >
      <label className="ed-field">
        {t("editor.tiles.label")}
        <input className="ed-input" name="label" required maxLength={40} defaultValue={values.label} lang={lang} data-testid="tile-label" />
      </label>

      {kind === "service" ? (
        <>
          <label className="ed-field">
            {t("editor.tiles.service")}
            <select className="ed-input" name="service" required defaultValue={values.service ?? ""} data-testid="tile-service">
              <option value="" disabled>
                —
              </option>
              {services.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="ed-field">
            {t("editor.tiles.serviceValue")}
            <input className="ed-input" name="value" required autoCapitalize="none" spellCheck={false} defaultValue={str(c.url)} data-testid="tile-value" />
          </label>
        </>
      ) : null}

      {kind === "link" ? (
        <label className="ed-field">
          {t("editor.tiles.url")}
          <input className="ed-input" name="url" required inputMode="url" autoCapitalize="none" spellCheck={false} defaultValue={str(c.url)} data-testid="tile-url" />
        </label>
      ) : null}

      {kind === "phone" || kind === "whatsapp" ? (
        <label className="ed-field">
          {t("editor.tiles.phone")}
          <input className="ed-input" name="value" type="tel" required autoComplete="tel" defaultValue={str(c.value)} data-testid="tile-value" />
        </label>
      ) : null}

      {kind === "email" ? (
        <label className="ed-field">
          {t("editor.tiles.email")}
          <input className="ed-input" name="value" type="email" required defaultValue={str(c.value)} data-testid="tile-value" />
        </label>
      ) : null}

      {kind === "map" ? (
        <>
          <label className="ed-field">
            {t("editor.tiles.address")}
            <input className="ed-input" name="value" required maxLength={300} defaultValue={str(c.value)} data-testid="tile-value" />
          </label>
          <label className="ed-field">
            {t("editor.tiles.mapUrl")}
            <input className="ed-input" name="url" inputMode="url" autoCapitalize="none" defaultValue={str(c.url)} />
          </label>
        </>
      ) : null}

      {kind === "panel" ? (
        <>
          <label className="ed-field">
            {t("editor.tiles.body")}
            <textarea className="ed-input" name="body" required maxLength={5000} defaultValue={body[lang] ?? ""} lang={lang} data-testid="tile-body" />
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-semibold">{t("editor.tiles.buttons")}</legend>
            {/* Si vedono i pulsanti compilati più uno vuoto: scrivendo nell'ultimo ne compare un altro (CSS, .ed-button-row). */}
            {Array.from({ length: MAX_PANEL_BUTTONS }, (_, i) => i + 1).map((n) => (
              <div key={n} className="ed-button-row grid gap-2" data-testid={`button-row-${n}`}>
                <input
                  className="ed-input"
                  name={`button_label_${n}`}
                  maxLength={30}
                  aria-label={t("editor.tiles.buttonLabel", { n })}
                  placeholder={t("editor.tiles.buttonLabel", { n })}
                  defaultValue={buttons[n - 1]?.label?.[lang] ?? Object.values(buttons[n - 1]?.label ?? {})[0] ?? ""}
                />
                <input
                  className="ed-input"
                  name={`button_href_${n}`}
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-label={t("editor.tiles.buttonHref", { n })}
                  placeholder={t("editor.tiles.buttonHref", { n })}
                  defaultValue={buttons[n - 1]?.href ?? ""}
                />
              </div>
            ))}
          </fieldset>
        </>
      ) : null}

      {kind === "wifi" ? (
        <>
          <label className="ed-field">
            {t("editor.tiles.ssid")}
            <input className="ed-input" name="ssid" required maxLength={32} autoCapitalize="none" spellCheck={false} defaultValue={str(c.ssid)} data-testid="tile-ssid" />
          </label>
          <label className="ed-field">
            {t("editor.tiles.password")}
            <input className="ed-input" name="password" maxLength={63} autoCapitalize="none" autoComplete="off" spellCheck={false} defaultValue={str(c.password)} data-testid="tile-password" />
          </label>
          <label className="ed-field">
            {t("editor.tiles.security")}
            <select className="ed-input" name="security" defaultValue={str(c.security) || "WPA"}>
              <option value="WPA">{t("editor.tiles.securityWPA")}</option>
              <option value="WEP">{t("editor.tiles.securityWEP")}</option>
              <option value="nopass">{t("editor.tiles.securityNone")}</option>
            </select>
          </label>
        </>
      ) : null}

      {showIconPicker ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-semibold">{t("editor.tiles.icon")}</legend>
          <TileGradients />
          <div className="ed-icon-grid">
            {Object.keys(TILE_ICONS).map((name) => (
              <label key={name} className="ed-icon-choice" title={name}>
                <input type="radio" name="icon" value={name} defaultChecked={name === icon} className="sr-only" aria-label={name} />
                <TileIcon name={name} className="size-6" colored />
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      {kind === "phone" || kind === "whatsapp" || kind === "email" || kind === "map" ? (
        <label className="ed-check">
          <input type="checkbox" name="in_action_bar" defaultChecked={values.inActionBar} data-testid="tile-in-bar" />
          {t("editor.tiles.inActionBar")}
        </label>
      ) : null}
    </ActionForm>
    </DraftSourceArea>
  );
}
