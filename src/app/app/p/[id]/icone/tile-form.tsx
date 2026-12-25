import { ActionForm } from "@/components/editor/action-form";
import { DraftSourceArea } from "@/components/editor/live/live-context";
import { TILE_ICONS, TileGradients, TileIcon } from "@/components/phone-screen/tile-icon";
import type { EditorProfile } from "@/lib/editor/context";
import type { TileKind } from "@/lib/editor/tiles";
import { PIN_TYPES, utcToZoned } from "@/lib/editor/tile-options";
import { DEFAULT_ICON } from "@/lib/editor/tiles";
import type { Translator } from "@/lib/i18n/translator";
import { FORM_KINDS } from "@/lib/tiles/form";
import { MAX_PANEL_BUTTONS } from "@/lib/tiles/links";

import { saveTile } from "../../../actions";

export type TileValues = {
  label: string;
  icon: string;
  service?: string | null;
  config: Record<string, unknown>;
  inActionBar: boolean;
};

/** Opzioni T7 (L1, L2, L4, L5) dell'icona e ciò che serve per mostrarle. */
export type TileOptionValues = {
  folders: { id: string; label: string }[];
  scheduling: boolean;
  timeZone: string;
  hasPin: boolean;
  parentId: string | null;
  highlight: string | null;
  warning: string | null;
  showFrom: string | null;
  showUntil: string | null;
};

type Service = { key: string; name: string; service_group: string };

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Modulo di un'icona per tipo; gli stessi controlli li rifà il server e il database. */
export function TileForm({
  profile,
  tileId,
  kind,
  values,
  options,
  services,
  t,
}: {
  profile: EditorProfile;
  tileId: string | null;
  kind: TileKind;
  values: TileValues;
  options: TileOptionValues;
  services: Service[];
  t: Translator;
}) {
  const lang = profile.defaultLanguage;
  const c = values.config;
  const body = (c.body ?? {}) as Record<string, string>;
  const buttons = (Array.isArray(c.buttons) ? c.buttons : []) as { label: Record<string, string>; href: string }[];
  const icon = values.icon || DEFAULT_ICON[kind];
  const showIconPicker = kind !== "service" && kind !== "whatsapp" && kind !== "folder" && kind !== "embed";
  const type = kind === "service" ? "link" : kind;
  const folders = options.folders.filter((f) => f.id !== tileId);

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
            <textarea className="ed-input" name="body" maxLength={5000} defaultValue={body[lang] ?? ""} lang={lang} data-testid="tile-body" />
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

      {kind === "embed" ? (
        <label className="ed-field">
          {t("editor.tiles.embedUrl")}
          <input className="ed-input" name="url" required inputMode="url" autoCapitalize="none" spellCheck={false} defaultValue={str(c.url)} data-testid="tile-url" />
          <span className="ed-hint">{t("editor.tiles.embedHint")}</span>
        </label>
      ) : null}

      {kind === "folder" ? <p className="ed-hint">{t("editor.tiles.folderHint")}</p> : null}

      {kind === "form" && !tileId ? (
        <fieldset className="ed-field" data-testid="tile-form-kind">
          <legend className="mb-1">{t("editor.form.kindTitle")}</legend>
          {FORM_KINDS.map((k, i) => (
            <label key={k} className="flex min-h-11 items-start gap-3 py-1">
              <input type="radio" name="form_kind" value={k} defaultChecked={i === 0} className="mt-1 size-5" data-testid={`form-kind-${k}`} />
              <span>
                <span className="block font-medium">{t(`editor.form.kind.${k}`)}</span>
                <span className="block text-sm text-muted">{t(`editor.form.kindHint.${k}`)}</span>
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}
      {kind === "form" && tileId ? <p className="ed-hint">{t("editor.form.tileHint")}</p> : null}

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

      <fieldset className="flex flex-col gap-3" data-testid="tile-options">
        <legend className="mb-1 font-semibold">{t("editor.tiles.options")}</legend>
        {kind !== "folder" && folders.length > 0 ? (
          <label className="ed-field">
            {t("editor.tiles.parent")}
            <select className="ed-input" name="parent_id" defaultValue={options.parentId ?? ""} data-testid="tile-parent">
              <option value="">{t("editor.tiles.parentNone")}</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="ed-field">
          {t("editor.tiles.highlight")}
          <select className="ed-input" name="highlight" defaultValue={options.highlight ?? ""} data-testid="tile-highlight">
            <option value="">{t("editor.tiles.highlightNone")}</option>
            <option value="pulse">{t("editor.tiles.highlightPulse")}</option>
            <option value="large">{t("editor.tiles.highlightLarge")}</option>
          </select>
        </label>
        <label className="ed-field">
          {t("editor.tiles.warning")}
          <select className="ed-input" name="content_warning" defaultValue={options.warning ?? ""} data-testid="tile-warning">
            <option value="">{t("editor.tiles.warningNone")}</option>
            <option value="adult">{t("editor.tiles.warningAdult")}</option>
            <option value="sensitive">{t("editor.tiles.warningSensitive")}</option>
          </select>
        </label>
        {PIN_TYPES.has(type) ? (
          <div className="flex flex-col gap-2">
            <label className="ed-field">
              {t("editor.tiles.pin")}
              <input
                className="ed-input"
                name="tile_pin"
                minLength={4}
                maxLength={20}
                pattern="[A-Za-z0-9]{4,20}"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                data-testid="tile-pin"
              />
              <span className="ed-hint">{t("editor.tiles.pinHint")}</span>
            </label>
            {options.hasPin ? (
              <>
                <p className="text-sm font-medium" data-testid="tile-pin-set">
                  {t("editor.tiles.pinSet")}
                </p>
                <label className="ed-check">
                  <input type="checkbox" name="tile_pin_remove" data-testid="tile-pin-remove" />
                  {t("editor.tiles.pinRemove")}
                </label>
              </>
            ) : null}
          </div>
        ) : null}
        {options.scheduling ? (
          <div className="flex flex-col gap-2">
            <span className="font-medium">{t("editor.tiles.schedule")}</span>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="ed-field">
                {t("editor.tiles.showFrom")}
                <input className="ed-input" type="datetime-local" name="show_from" defaultValue={utcToZoned(options.showFrom, options.timeZone)} data-testid="tile-show-from" />
              </label>
              <label className="ed-field">
                {t("editor.tiles.showUntil")}
                <input className="ed-input" type="datetime-local" name="show_until" defaultValue={utcToZoned(options.showUntil, options.timeZone)} data-testid="tile-show-until" />
              </label>
            </div>
            <span className="ed-hint">{t("editor.tiles.scheduleHint", { zone: options.timeZone })}</span>
          </div>
        ) : (
          <p className="ed-hint" data-testid="tile-schedule-pro">
            {t("editor.tiles.schedulePro")}
          </p>
        )}
      </fieldset>
    </ActionForm>
    </DraftSourceArea>
  );
}
