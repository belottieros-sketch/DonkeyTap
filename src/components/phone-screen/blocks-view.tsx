import { Clock, Copy, Globe, Info, KeyRound, Mail, MessageCircle, Phone, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { openingState, WEEKDAYS, type OpeningState, type Weekday } from "@/lib/hours";
import {
  activePeriodIndex,
  contactItemHref,
  displayPhone,
  groupDays,
  localWeekday,
  nextWeekday,
  periodHours,
  type Block,
  type BlockOf,
  type ContactKind,
  type WeeklyColor,
} from "@/lib/tiles/blocks";

import { SecretCopy, SecretText } from "./codes";
import { ev, Text, type Ctx } from "./phone-screen";

/*
 * Schede a blocchi (T5, C1): contatti da toccare, orari con il periodo in
 * corso e lo stato aperto/chiuso, calendario settimanale (raccolta rifiuti),
 * elenchi, avvisi e testo. Componente isomorfo: le parti che dipendono
 * dall'ora corrente passano da `ctx.renderNow` (sul server dopo `io()`);
 * finché non arrivano si vede lo stesso blocco senza evidenziazioni.
 */

const COLORS: Record<WeeklyColor, string> = {
  brown: "#8b5a2b",
  grey: "#8a8f98",
  green: "#2e9d4f",
  yellow: "#f2c419",
  blue: "#2f7de1",
  white: "#ffffff",
  red: "#e0413a",
  orange: "#f08a24",
  purple: "#8a4fd0",
  black: "#1d1d1f",
};

const CONTACT_ICON: Record<ContactKind, typeof Phone> = { phone: Phone, whatsapp: MessageCircle, email: Mail, web: Globe };
const CONTACT_EVENT: Record<ContactKind, string> = { phone: "call", whatsapp: "whatsapp", email: "email", web: "link" };

/** Nome breve o lungo del giorno nella lingua del visitatore (2026-01-05 era un lunedì). */
export function dayName(day: Weekday, locale: string, width: "short" | "long" = "short"): string {
  return new Intl.DateTimeFormat(locale, { weekday: width, timeZone: "UTC" }).format(
    new Date(Date.UTC(2026, 0, 5 + WEEKDAYS.indexOf(day))),
  );
}

/** "Chiude alle 19:00", "Apre domani alle 9:00"… (stesse frasi del riquadro del profilo). */
export function openingDetail(state: OpeningState, ctx: Ctx): string | null {
  const { t } = ctx;
  if (state.open) return t("screen.closesAt", { time: state.closesAt });
  if (!state.opensAt) return null;
  const { time, dayOffset, weekday } = state.opensAt;
  if (dayOffset === 0) return t("screen.opensToday", { time });
  if (dayOffset === 1) return t("screen.opensTomorrow", { time });
  return t("screen.opensOn", { day: dayName(weekday, ctx.locale, "long"), time });
}

function timed(ctx: Ctx, render: (now: Date | null) => ReactNode): ReactNode {
  return ctx.renderNow ? ctx.renderNow(() => render(new Date()), render(null)) : render(new Date());
}

export function BlocksView({ blocks, ctx, tileId }: { blocks: Block[]; ctx: Ctx; tileId: string }) {
  if (blocks.length === 0) return null;
  return (
    <div className="flex flex-col gap-4" data-testid="panel-blocks">
      {blocks.map((block, i) => (
        <BlockView key={i} block={block} ctx={ctx} tileId={tileId} index={i} />
      ))}
    </div>
  );
}

function BlockView({ block, ctx, tileId, index }: { block: Block; ctx: Ctx; tileId: string; index: number }) {
  switch (block.type) {
    case "code":
      return <CodeBlock block={block} ctx={ctx} tileId={tileId} index={index} />;
    case "contacts":
      return <ContactsBlock block={block} ctx={ctx} tileId={tileId} />;
    case "hours":
      return timed(ctx, (now) => <HoursBlock block={block} ctx={ctx} now={now} />);
    case "weekly":
      return timed(ctx, (now) => <WeeklyBlock block={block} ctx={ctx} now={now} />);
    case "list":
      return (
        <Section block={block} ctx={ctx} type="list">
          <ul className="dt-block-list">
            {block.items.map((item, i) => (
              <li key={i}>
                <Text value={item} ctx={ctx} className="dt-break" />
              </li>
            ))}
          </ul>
        </Section>
      );
    case "notice": {
      const Icon = block.tone === "warning" ? TriangleAlert : Info;
      return (
        <section className="dt-block-notice" data-tone={block.tone} data-block="notice">
          <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <div className="min-w-0">
            {block.title ? <Text value={block.title} ctx={ctx} as="h2" className="dt-break font-semibold" /> : null}
            <Text value={block.body} ctx={ctx} as="p" className="dt-break whitespace-pre-line" />
          </div>
        </section>
      );
    }
    case "text":
      return (
        <Section block={block} ctx={ctx} type="text">
          <Text value={block.body} ctx={ctx} as="p" className={`dt-break whitespace-pre-line px-4 pb-4 leading-relaxed ${block.title ? "" : "pt-3"}`} />
        </Section>
      );
  }
}

function Section({ block, ctx, type, children, extra }: {
  block: Block;
  ctx: Ctx;
  type: Block["type"];
  children: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <section className="dt-card dt-block" data-block={type}>
      {block.title || extra ? (
        <header className="dt-block-head">
          {block.title ? <Text value={block.title} ctx={ctx} as="h2" className="dt-break font-semibold" /> : null}
          {extra}
        </header>
      ) : (
        <div className="h-1" />
      )}
      {children}
    </section>
  );
}

function ContactsBlock({ block, ctx, tileId }: { block: BlockOf<"contacts">; ctx: Ctx; tileId: string }) {
  return (
    <Section block={block} ctx={ctx} type="contacts">
      <ul>
        {block.items.map((item, i) => {
          const Icon = CONTACT_ICON[item.kind];
          const external = item.kind === "web" || item.kind === "whatsapp";
          const shown =
            item.kind === "web"
              ? item.value.replace(/^https:\/\//, "").replace(/\/$/, "")
              : item.kind === "phone" || item.kind === "whatsapp"
                ? displayPhone(item.value)
                : item.value;
          return (
            <li key={i}>
              <a
                href={contactItemHref(item)}
                className="dt-block-contact"
                data-kind={item.kind}
                {...ev(CONTACT_EVENT[item.kind], tileId)}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              >
                <span className="min-w-0 flex-1">
                  <Text value={item.label} ctx={ctx} className="dt-break block font-medium" />
                  {item.note ? <Text value={item.note} ctx={ctx} className="dt-break block text-sm text-[var(--dt-muted)]" /> : null}
                  <span className="block break-all text-sm text-[var(--dt-muted)]">{shown}</span>
                </span>
                <span className="dt-block-contact-icon">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                {external ? <span className="sr-only"> ({ctx.t("screen.newWindow")})</span> : null}
              </a>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function HoursBlock({ block, ctx, now }: { block: BlockOf<"hours">; ctx: Ctx; now: Date | null }) {
  const tz = ctx.data.profile.timezone;
  const active = now ? activePeriodIndex(block.periods, tz, now) : null;
  const state = now && active !== null ? openingState(periodHours(block.periods[active]), tz, now) : null;
  const detail = state ? openingDetail(state, ctx) : null;
  const status = state ? (
    <p className="dt-block-status" data-open={state.open} data-testid="block-opening">
      <Clock aria-hidden="true" className="size-3.5" />
      <span className="font-semibold">{state.open ? ctx.t("screen.openNow") : ctx.t("screen.closedNow")}</span>
      {detail ? <span className="text-[var(--dt-muted)]">· {detail}</span> : null}
    </p>
  ) : null;

  return (
    <Section block={block} ctx={ctx} type="hours" extra={status}>
      <div className="flex flex-col">
        {block.periods.map((period, i) => {
          const current = active === i && block.periods.length > 1;
          return (
            <div key={i} className="dt-block-period" data-current={current || undefined}>
              {period.label || current ? (
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  {period.label ? <Text value={period.label} ctx={ctx} className="dt-break" /> : null}
                  {current ? <span className="dt-block-badge">{ctx.t("screen.blocks.now")}</span> : null}
                </p>
              ) : null}
              <dl className="dt-block-days">
                {groupDays(period.days).map((group) => (
                  <div key={group.from} className="contents">
                    <dt>
                      {group.from === group.to
                        ? dayName(group.from, ctx.locale)
                        : `${dayName(group.from, ctx.locale)}–${dayName(group.to, ctx.locale)}`}
                    </dt>
                    <dd>
                      {group.ranges.length === 0 ? (
                        <span className="text-[var(--dt-muted)]">{ctx.t("screen.blocks.closed")}</span>
                      ) : (
                        group.ranges.map(([from, to], r) => (
                          <span key={r} className="block tabular-nums">
                            {from}–{to}
                          </span>
                        ))
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function WeeklyBlock({ block, ctx, now }: { block: BlockOf<"weekly">; ctx: Ctx; now: Date | null }) {
  const today = now ? localWeekday(now, ctx.data.profile.timezone) : null;
  const tomorrow = today ? nextWeekday(today) : null;
  const days = WEEKDAYS.filter((day) => block.items.some((item) => item.day === day));
  return (
    <Section block={block} ctx={ctx} type="weekly">
      <ul>
        {days.map((day) => (
          <li key={day} className="dt-block-weekday" data-today={day === today || undefined}>
            <span className="dt-block-weekday-name">
              {dayName(day, ctx.locale, "long")}
              {day === today ? <span className="dt-block-badge">{ctx.t("screen.blocks.today")}</span> : null}
              {day === tomorrow ? <span className="dt-block-badge" data-soft="">{ctx.t("screen.blocks.tomorrow")}</span> : null}
            </span>
            <ul className="flex min-w-0 flex-col gap-1">
              {block.items
                .filter((item) => item.day === day)
                .map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    {item.color ? (
                      <span aria-hidden="true" className="dt-block-dot" style={{ background: COLORS[item.color] }} />
                    ) : (
                      <span aria-hidden="true" className="dt-block-dot" data-empty="" />
                    )}
                    <Text value={item.label} ctx={ctx} className="dt-break min-w-0" />
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/**
 * Codici d'accesso (C4): nome, codice e tasto Copia. Con il PIN il codice
 * arriva vuoto e lo mostra SecretText dopo lo sblocco (codes.tsx).
 */
function CodeBlock({ block, ctx, tileId, index }: { block: BlockOf<"code">; ctx: Ctx; tileId: string; index: number }) {
  const labels = { copy: ctx.t("screen.codes.copy"), copied: ctx.t("screen.codes.copied"), failed: ctx.t("wifi.copyFailed") };
  return (
    <Section block={block} ctx={ctx} type="code">
      <ul>
        {block.items.map((item, i) => (
          <li key={i} className="dt-block-code">
            <span className="dt-block-contact-icon">
              <KeyRound aria-hidden="true" className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <Text value={item.label} ctx={ctx} className="dt-break block text-sm text-[var(--dt-muted)]" />
              <span className="block font-mono text-lg font-semibold tracking-wide">
                <SecretText value={item.value} tileId={tileId} block={index} index={i} testId="code-value" />
              </span>
            </span>
            <SecretCopy
              value={item.value}
              tileId={tileId}
              block={index}
              index={i}
              labels={labels}
              icon={<Copy aria-hidden="true" className="size-5" />}
              testId="code-copy"
              compact
            />
          </li>
        ))}
      </ul>
    </Section>
  );
}
