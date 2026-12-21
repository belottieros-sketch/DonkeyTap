import { FileText } from "lucide-react";

import { localized } from "@/lib/i18n/config";
import { formatPrice, menuFileUrl, usedAllergens, type MenuItem, type PublicMenu } from "@/lib/menu/menu-data";

import { MenuFilter } from "./menu-filter";
import { ev, plain, Text, type Ctx } from "./phone-screen";

/*
 * Menù impaginato (T4, R1–R4): sezioni da scorrere, piatti con prezzo nella
 * valuta dell'organizzazione, allergeni numerati con legenda e filtro,
 * piatti esauriti in grigio. In fondo: nota, PDF (R2), Instagram (R4) e
 * Chiama/WhatsApp per prenotare o ordinare (R3). Componente isomorfo.
 */

export function MenuView({ menu, ctx, tileId }: { menu: PublicMenu | null; ctx: Ctx; tileId: string }) {
  if (!menu) return <p className="dt-card p-4 text-[var(--dt-muted)]">{ctx.t("screen.menu.empty")}</p>;
  const allergens = usedAllergens(menu);
  const allergenName = (n: number) => {
    const a = menu.allergens.find((x) => x.number === n);
    return a ? plain(a.names, ctx) : String(n);
  };
  const sections = menu.sections.filter((s) => s.items.length > 0);
  const contacts = ctx.data.tiles.filter((t) => t.action.kind === "external" && (t.contactKind === "phone" || t.contactKind === "whatsapp"));
  const call = contacts.find((t) => t.contactKind === "phone");
  const whatsapp = contacts.find((t) => t.contactKind === "whatsapp");
  const instagram = ctx.data.tiles.find((t) => t.service?.key === "instagram" && t.action.kind === "external");
  const href = (t: typeof call) => (t && t.action.kind === "external" ? t.action.href : "");

  return (
    <div className="flex flex-col gap-4" data-menu data-testid="menu">
      {sections.length > 1 ? (
        <nav aria-label={ctx.t("screen.menu.sections")} className="dt-menu-nav" data-testid="menu-nav">
          {sections.map((s) => (
            <a key={s.id} href={`#s-${s.id}`} className="dt-menu-chip">
              <Text value={s.name} ctx={ctx} />
            </a>
          ))}
        </nav>
      ) : null}

      {allergens.length ? (
        <MenuFilter
          allergens={allergens.map((a) => ({ number: a.number, name: plain(a.names, ctx) }))}
          labels={{ title: ctx.t("screen.menu.filter"), hint: ctx.t("screen.menu.filterHint"), active: ctx.t("screen.menu.filterActive") }}
        />
      ) : null}

      {sections.length === 0 && !menu.pdf ? <p className="dt-card p-4 text-[var(--dt-muted)]">{ctx.t("screen.menu.empty")}</p> : null}

      {sections.map((section) => (
        <section key={section.id} id={`s-${section.id}`} className="dt-menu-section" aria-labelledby={`h-${section.id}`}>
          <h2 id={`h-${section.id}`} className="dt-break px-1 text-lg font-bold">
            <Text value={section.name} ctx={ctx} />
          </h2>
          <ul className="dt-card divide-y divide-[var(--dt-line)]">
            {section.items.map((item) => (
              <Dish key={item.id} item={item} menu={menu} ctx={ctx} allergenName={allergenName} />
            ))}
          </ul>
        </section>
      ))}

      {Object.keys(menu.note).length ? <Text value={menu.note} ctx={ctx} as="p" className="dt-break whitespace-pre-line px-1 text-sm text-[var(--dt-muted)]" /> : null}

      {allergens.length ? (
        <section className="dt-card p-4 text-sm" aria-labelledby="menu-legend" data-testid="menu-legend">
          <h2 id="menu-legend" className="mb-2 font-semibold">
            {ctx.t("screen.menu.legend")}
          </h2>
          <ul className="grid grid-cols-1 gap-1 min-[360px]:grid-cols-2">
            {allergens.map((a) => (
              <li key={a.number} className="flex items-center gap-2">
                <span className="dt-allergen" aria-hidden="true">
                  {a.number}
                </span>
                <Text value={a.names} ctx={ctx} />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-[var(--dt-muted)]">{ctx.t("screen.menu.allergenNotice")}</p>
        </section>
      ) : null}

      <div className="flex flex-col gap-2" data-testid="menu-actions">
        {menu.pdf ? (
          <a href={menuFileUrl("menu-files", menu.pdf)} className="dt-button" data-variant="soft" target="_blank" rel="noopener" {...ev("link", tileId)}>
            <FileText aria-hidden="true" className="size-5" />
            {ctx.t("screen.menu.pdf")}
            <span className="sr-only"> ({ctx.t("screen.newWindow")})</span>
          </a>
        ) : null}
        {call ? (
          <a href={href(call)} className="dt-button" {...ev("call", call.id)}>
            {ctx.t("screen.menu.call")}
          </a>
        ) : null}
        {whatsapp ? (
          <a href={href(whatsapp)} className="dt-button" data-variant={call ? "soft" : undefined} target="_blank" rel="noopener noreferrer" {...ev("whatsapp", whatsapp.id)}>
            {ctx.t("screen.menu.whatsapp")}
            <span className="sr-only"> ({ctx.t("screen.newWindow")})</span>
          </a>
        ) : null}
        {instagram ? (
          <a href={href(instagram)} className="dt-button" data-variant="soft" target="_blank" rel="noopener noreferrer" data-testid="menu-instagram" {...ev("link", instagram.id)}>
            {ctx.t("screen.menu.instagram")}
            <span className="sr-only"> ({ctx.t("screen.newWindow")})</span>
          </a>
        ) : null}
      </div>
    </div>
  );
}

function Dish({ item, menu, ctx, allergenName }: { item: MenuItem; menu: PublicMenu; ctx: Ctx; allergenName: (n: number) => string }) {
  const name = localized(item.name, ctx.locale, ctx.data.profile.defaultLanguage);
  return (
    <li className="dt-menu-item" data-a={item.allergens.join(" ")} data-available={item.available || undefined} data-testid="menu-item">
      {item.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- foto già ridotta nel telefono del titolare
        <img src={menuFileUrl("menu-photos", item.photo)} alt="" loading="lazy" decoding="async" width={72} height={72} className="dt-menu-photo" />
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="dt-break min-w-0 font-semibold leading-snug" lang={name && name.lang !== ctx.locale ? name.lang : undefined}>
            {name?.text}
          </h3>
          {item.price_cents !== null ? (
            <span className="shrink-0 font-semibold tabular-nums" data-testid="menu-price">
              {formatPrice(item.price_cents, menu.currency, ctx.locale)}
            </span>
          ) : null}
        </div>
        <Text value={item.description} ctx={ctx} as="p" className="dt-break text-sm leading-snug text-[var(--dt-muted)]" />
        {item.allergens.length || !item.available ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {!item.available ? (
              <span className="dt-menu-soldout" data-testid="menu-soldout">
                {ctx.t("screen.menu.soldOut")}
              </span>
            ) : null}
            {item.allergens.map((n) => (
              <span key={n} className="dt-allergen" title={allergenName(n)} aria-hidden="true">
                {n}
              </span>
            ))}
            {item.allergens.length ? (
              <span className="sr-only">
                {ctx.t("screen.menu.allergens")}: {item.allergens.map(allergenName).join(", ")}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}
