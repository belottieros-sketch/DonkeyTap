import { ActionForm } from "@/components/editor/action-form";
import { DraftSourceArea } from "@/components/editor/live/live-context";
import { dayName } from "@/components/phone-screen/blocks-view";
import type { EditorProfile } from "@/lib/editor/context";
import { MAX_PERIODS, MAX_RANGES } from "@/lib/editor/blocks";
import { WEEKDAYS } from "@/lib/hours";
import type { Translator } from "@/lib/i18n/translator";
import { BLOCK_LIMITS, contactKinds, WEEKLY_COLORS, type Block, type BlockOf, type BlockType } from "@/lib/tiles/blocks";

import { saveBlock } from "../../../../block-actions";

/*
 * Modulo di un blocco (T5, C1), un tipo per pagina come i piatti del menù.
 * Le righe ripetute (contatti, calendario) mostrano le compilate più una
 * vuota: scrivendo nell'ultima ne compare un'altra (CSS, .ed-repeat).
 * Gli stessi controlli li rifanno il server e il database.
 */

type Props = {
  profile: EditorProfile;
  tileId: string;
  index: number | null;
  type: BlockType;
  block: Block | undefined;
  t: Translator;
  locale: string;
};

const pick = (value: Record<string, string> | undefined, lang: string) => (value ? (value[lang] ?? Object.values(value)[0] ?? "") : "");

export function BlockForm({ profile, tileId, index, type, block, t, locale }: Props) {
  const lang = profile.defaultLanguage;
  const of = <T extends BlockType>(k: T) => (block?.type === k ? (block as BlockOf<T>) : undefined);

  return (
    <DraftSourceArea source={{ mode: "block", tileId, index, type }}>
      <ActionForm
        action={saveBlock.bind(null, profile.id, tileId, index, type)}
        submitLabel={t("editor.save")}
        pendingLabel={t("editor.saving")}
        testId="block-form"
      >
        <label className="ed-field">
          {t("editor.blocks.blockTitle")}
          <input className="ed-input" name="title" maxLength={BLOCK_LIMITS.title} lang={lang} defaultValue={pick(block?.title, lang)} data-testid="block-title" />
        </label>

        {type === "contacts" ? <ContactsFields block={of("contacts")} lang={lang} t={t} /> : null}
        {type === "hours" ? <HoursFields block={of("hours")} lang={lang} t={t} locale={locale} /> : null}
        {type === "weekly" ? <WeeklyFields block={of("weekly")} lang={lang} t={t} locale={locale} /> : null}
        {type === "code" ? <CodeFields block={of("code")} lang={lang} t={t} /> : null}

        {type === "list" ? (
          <label className="ed-field">
            {t("editor.blocks.listItems")}
            <span className="ed-hint">{t("editor.blocks.listHint")}</span>
            <textarea
              className="ed-input"
              name="items"
              rows={8}
              required
              lang={lang}
              defaultValue={(of("list")?.items ?? []).map((i) => pick(i, lang)).join("\n")}
              data-testid="block-items"
            />
          </label>
        ) : null}

        {type === "notice" ? (
          <label className="ed-field">
            {t("editor.blocks.tone")}
            <select className="ed-input" name="tone" defaultValue={of("notice")?.tone ?? "info"} data-testid="block-tone">
              <option value="info">{t("editor.blocks.toneInfo")}</option>
              <option value="warning">{t("editor.blocks.toneWarning")}</option>
            </select>
          </label>
        ) : null}

        {type === "notice" || type === "text" ? (
          <label className="ed-field">
            {t("editor.blocks.body")}
            <textarea
              className="ed-input"
              name="body"
              rows={type === "text" ? 8 : 4}
              required
              maxLength={type === "notice" ? BLOCK_LIMITS.notice : BLOCK_LIMITS.text}
              lang={lang}
              defaultValue={pick(of("notice")?.body ?? of("text")?.body, lang)}
              data-testid="block-body"
            />
          </label>
        ) : null}
      </ActionForm>
    </DraftSourceArea>
  );
}

/** C4: codici d'accesso. Con il PIN della casa gli ospiti li vedono solo dopo averlo scritto. */
function CodeFields({ block, lang, t }: { block: BlockOf<"code"> | undefined; lang: string; t: Translator }) {
  const items = block?.items ?? [];
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 font-semibold">{t("editor.blocks.type.code")}</legend>
      <p className="ed-hint">{t("editor.blocks.codeHint")}</p>
      {Array.from({ length: BLOCK_LIMITS.codes }, (_, i) => i + 1).map((n) => {
        const item = items[n - 1];
        return (
          <div key={n} className="ed-repeat grid grid-cols-2 gap-2 rounded-xl border border-line p-2" data-testid={`code-row-${n}`}>
            <input
              className="ed-input"
              name={`k${n}_label`}
              data-key=""
              maxLength={BLOCK_LIMITS.codeLabel}
              lang={lang}
              placeholder={`${t("editor.blocks.codeLabel")} ${n}`}
              aria-label={`${t("editor.blocks.codeLabel")} ${n}`}
              defaultValue={pick(item?.label, lang)}
            />
            <input
              className="ed-input font-mono"
              name={`k${n}_value`}
              maxLength={BLOCK_LIMITS.codeValue}
              autoComplete="off"
              spellCheck={false}
              placeholder={t("editor.blocks.codeValue")}
              aria-label={`${t("editor.blocks.codeValue")} ${n}`}
              defaultValue={item?.value ?? ""}
            />
          </div>
        );
      })}
    </fieldset>
  );
}

function ContactsFields({ block, lang, t }: { block: BlockOf<"contacts"> | undefined; lang: string; t: Translator }) {
  const items = block?.items ?? [];
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 font-semibold">{t("editor.blocks.type.contacts")}</legend>
      <p className="ed-hint">{t("editor.blocks.contactsHint")}</p>
      {Array.from({ length: BLOCK_LIMITS.contacts }, (_, i) => i + 1).map((n) => {
        const item = items[n - 1];
        return (
          <div key={n} className="ed-repeat grid gap-2 rounded-xl border border-line p-2" data-testid={`contact-row-${n}`}>
            <input
              className="ed-input"
              name={`c${n}_label`}
              data-key=""
              maxLength={BLOCK_LIMITS.contactLabel}
              lang={lang}
              placeholder={`${t("editor.blocks.contactLabel")} ${n}`}
              aria-label={`${t("editor.blocks.contactLabel")} ${n}`}
              defaultValue={pick(item?.label, lang)}
            />
            <div className="grid grid-cols-2 gap-2">
              <select className="ed-input" name={`c${n}_kind`} defaultValue={item?.kind ?? "phone"} aria-label={t("editor.blocks.contactKind")}>
                {contactKinds.map((k) => (
                  <option key={k} value={k}>
                    {t(`editor.blocks.kind.${k}`)}
                  </option>
                ))}
              </select>
              <input
                className="ed-input"
                name={`c${n}_value`}
                autoCapitalize="none"
                spellCheck={false}
                placeholder={t("editor.blocks.contactValue")}
                aria-label={t("editor.blocks.contactValue")}
                defaultValue={item?.value ?? ""}
              />
            </div>
            <input
              className="ed-input"
              name={`c${n}_note`}
              maxLength={BLOCK_LIMITS.contactNote}
              lang={lang}
              placeholder={t("editor.blocks.contactNote")}
              aria-label={t("editor.blocks.contactNote")}
              defaultValue={pick(item?.note, lang)}
            />
          </div>
        );
      })}
    </fieldset>
  );
}

function DateSelects({ prefix, value, t, locale }: { prefix: string; value: string | undefined; t: Translator; locale: string }) {
  const [month, day] = value ? value.split("-").map(Number) : [0, 0];
  const months = Array.from({ length: 12 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, i, 1))),
  );
  return (
    <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2">
      <select className="ed-input" name={`${prefix}_day`} defaultValue={day ? String(day) : ""} aria-label={t("editor.blocks.day")}>
        <option value="">{t("editor.blocks.day")}</option>
        {Array.from({ length: 31 }, (_, i) => (
          <option key={i} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </select>
      <select className="ed-input" name={`${prefix}_month`} defaultValue={month ? String(month) : ""} aria-label={t("editor.blocks.month")}>
        <option value="">{t("editor.blocks.month")}</option>
        {months.map((name, i) => (
          <option key={i} value={i + 1}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}

function HoursFields({ block, lang, t, locale }: { block: BlockOf<"hours"> | undefined; lang: string; t: Translator; locale: string }) {
  const periods = block?.periods ?? [];
  // Due fasce per giorno; la terza solo se è già usata.
  const ranges = periods.some((p) => Object.values(p.days).some((r) => (r?.length ?? 0) > 2)) ? MAX_RANGES : 2;

  const period = (p: number) => {
    const saved = periods[p - 1];
    const fields = (
      <div className="flex flex-col gap-3">
        <label className="ed-field">
          {t("editor.blocks.periodLabel")}
          <input className="ed-input" name={`p${p}_label`} maxLength={BLOCK_LIMITS.periodLabel} lang={lang} defaultValue={pick(saved?.label, lang)} data-testid={`period-${p}-label`} />
        </label>
        <div className="grid gap-2">
          <span className="ed-hint">{t("editor.blocks.periodHint")}</span>
          <span className="text-sm font-semibold">{t("editor.blocks.periodFrom")}</span>
          <DateSelects prefix={`p${p}_from`} value={saved?.from} t={t} locale={locale} />
          <span className="text-sm font-semibold">{t("editor.blocks.periodTo")}</span>
          <DateSelects prefix={`p${p}_to`} value={saved?.to} t={t} locale={locale} />
        </div>
        <p className="ed-hint">{t("editor.blocks.hoursHint")}</p>
        <div className="flex flex-col divide-y divide-line">
          {WEEKDAYS.map((day) => (
            <div key={day} className="grid gap-1 py-2" data-testid={`period-${p}-${day}`}>
              <span className="font-semibold capitalize">{dayName(day, locale, "long")}</span>
              {Array.from({ length: ranges }, (_, r) => r + 1).map((r) => {
                const value = saved?.days[day]?.[r - 1];
                return (
                  <div key={r} className="grid grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm">
                    <span className="text-muted">{t("editor.blocks.rangeFrom")}</span>
                    <input
                      className="ed-input"
                      type="time"
                      name={`p${p}_${day}_${r}_from`}
                      defaultValue={value?.[0] ?? ""}
                      aria-label={`${dayName(day, locale, "long")} ${r}: ${t("editor.blocks.rangeFrom")}`}
                    />
                    <span className="text-muted">{t("editor.blocks.rangeTo")}</span>
                    <input
                      className="ed-input"
                      type="time"
                      name={`p${p}_${day}_${r}_to`}
                      defaultValue={value?.[1] ?? ""}
                      aria-label={`${dayName(day, locale, "long")} ${r}: ${t("editor.blocks.rangeTo")}`}
                    />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
    return fields;
  };

  return (
    <div className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-semibold">{t("editor.blocks.period", { n: 1 })}</legend>
        {period(1)}
      </fieldset>
      {Array.from({ length: MAX_PERIODS - 1 }, (_, i) => i + 2).map((p) => (
        <details key={p} className="rounded-xl border border-line p-3" open={periods.length >= p} data-testid={`period-${p}`}>
          <summary className="min-h-11 cursor-pointer content-center font-semibold">
            {t("editor.blocks.period", { n: p })} · {t("editor.blocks.otherPeriod")}
          </summary>
          <div className="pt-3">{period(p)}</div>
        </details>
      ))}
    </div>
  );
}

function WeeklyFields({ block, lang, t, locale }: { block: BlockOf<"weekly"> | undefined; lang: string; t: Translator; locale: string }) {
  const items = block?.items ?? [];
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 font-semibold">{t("editor.blocks.type.weekly")}</legend>
      <p className="ed-hint">{t("editor.blocks.weeklyHint")}</p>
      {Array.from({ length: BLOCK_LIMITS.weeklyItems }, (_, i) => i + 1).map((n) => {
        const item = items[n - 1];
        return (
          <div key={n} className="ed-repeat grid gap-2 rounded-xl border border-line p-2" data-testid={`weekly-row-${n}`}>
            <input
              className="ed-input"
              name={`w${n}_label`}
              data-key=""
              maxLength={BLOCK_LIMITS.weeklyLabel}
              lang={lang}
              placeholder={`${t("editor.blocks.weeklyLabel")} ${n}`}
              aria-label={`${t("editor.blocks.weeklyLabel")} ${n}`}
              defaultValue={pick(item?.label, lang)}
            />
            <div className="grid grid-cols-2 gap-2">
              <select className="ed-input" name={`w${n}_day`} defaultValue={item?.day ?? "mon"} aria-label={t("editor.blocks.weeklyDay")}>
                {WEEKDAYS.map((day) => (
                  <option key={day} value={day}>
                    {dayName(day, locale, "long")}
                  </option>
                ))}
              </select>
              <select className="ed-input" name={`w${n}_color`} defaultValue={item?.color ?? ""} aria-label={t("editor.blocks.weeklyColor")}>
                <option value="">{t("editor.blocks.noColor")}</option>
                {WEEKLY_COLORS.map((c) => (
                  <option key={c} value={c}>
                    {t(`editor.blocks.color.${c}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        );
      })}
    </fieldset>
  );
}
