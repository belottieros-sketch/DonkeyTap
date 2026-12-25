import { FileText, X } from "lucide-react";

import { localized } from "@/lib/i18n/config";
import { formatPrice, menuFileUrl, usedAllergens, type MenuItem, type MenuStyle, type PublicMenu } from "@/lib/menu/menu-data";

import { MenuArtGradients, MenuArtTile, MenuGlyph } from "./menu-art";

import { MenuFilter } from "./menu-filter";
import { ev, plain, Text, type Ctx } from "./phone-screen";

/*
 * Menù impaginato (T4, R1–R4): sezioni da scorrere, piatti con prezzo nella
 * valuta dell'organizzazione, allergeni numerati con legenda e filtro,
 * piatti esauriti in grigio. In fondo: nota, PDF (R2), Instagram (R4) e
 * Chiama/WhatsApp per prenotare o ordinare (R3). Componente isomorfo.
 *
 * Quattro aspetti scelti dal titolare (menus.style): classico elegante,
 * icone per categoria, schede con foto grande, griglia di foto (il piatto
 * si apre in una finestra con il popover del browser, senza JavaScript).
 * Un piatto senza foto mostra il disegno della sua categoria.
 */

type Section = PublicMenu["sections"][number];
type DishProps = { item: MenuItem; section: Section; menu: PublicMenu; ctx: Ctx; allergenName: (n: number) => string };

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
    <div className="flex flex-col gap-4" data-menu data-menu-style={menu.style} data-testid="menu">
      {menu.style !== "elegant" ? <MenuArtGradients /> : null}
      {sections.length > 1 ? (
        <nav aria-label={ctx.t("screen.menu.sections")} className="dt-menu-nav" data-testid="menu-nav">
          {sections.map((s) => (
            <a key={s.id} href={`#s-${s.id}`} className="dt-menu-chip">
              {menu.style === "icons" ? <MenuGlyph icon={s.icon} className="size-4" /> : null}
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
        <MenuSection key={section.id} section={section} menu={menu} ctx={ctx} allergenName={allergenName} />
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

function MenuSection({ section, menu, ctx, allergenName }: { section: Section; menu: PublicMenu; ctx: Ctx; allergenName: (n: number) => string }) {
  const style: MenuStyle = menu.style;
  const heading =
    style === "elegant" ? (
      <h2 id={`h-${section.id}`} className="dt-menu-elegant-title dt-break">
        <Text value={section.name} ctx={ctx} />
      </h2>
    ) : (
      <h2 id={`h-${section.id}`} className="dt-break flex items-center gap-3 px-1 text-lg font-bold">
        {style === "icons" ? (
          <span className="dt-menu-badge">
            <MenuGlyph icon={section.icon} className="size-5" />
          </span>
        ) : null}
        <Text value={section.name} ctx={ctx} />
      </h2>
    );
  const props = (item: MenuItem): DishProps => ({ item, section, menu, ctx, allergenName });
  return (
    <section id={`s-${section.id}`} className="dt-menu-section" aria-labelledby={`h-${section.id}`}>
      {heading}
      {style === "elegant" ? (
        <ul className="flex flex-col gap-4 px-1">
          {section.items.map((item) => (
            <ElegantDish key={item.id} {...props(item)} />
          ))}
        </ul>
      ) : style === "cards" ? (
        <ul className="flex flex-col gap-3">
          {section.items.map((item) => (
            <CardDish key={item.id} {...props(item)} />
          ))}
        </ul>
      ) : style === "grid" ? (
        <ul className="grid grid-cols-2 gap-3">
          {section.items.map((item) => (
            <GridDish key={item.id} {...props(item)} />
          ))}
        </ul>
      ) : (
        <ul className="dt-card divide-y divide-[var(--dt-line)]">
          {section.items.map((item) => (
            <IconDish key={item.id} {...props(item)} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Attributi comuni di un piatto: allergeni per il filtro, disponibilità, test. */
const dishAttrs = (item: MenuItem) => ({
  "data-a": item.allergens.join(" "),
  "data-available": item.available || undefined,
  "data-testid": "menu-item",
});

function DishName({ item, ctx, className }: { item: MenuItem; ctx: Ctx; className: string }) {
  const name = localized(item.name, ctx.locale, ctx.data.profile.defaultLanguage);
  return (
    <h3 className={className} lang={name && name.lang !== ctx.locale ? name.lang : undefined}>
      {name?.text}
    </h3>
  );
}

function Price({ item, menu, ctx, className = "" }: { item: MenuItem; menu: PublicMenu; ctx: Ctx; className?: string }) {
  if (item.price_cents === null) return null;
  return (
    <span className={`shrink-0 whitespace-nowrap font-semibold tabular-nums ${className}`} data-testid="menu-price">
      {formatPrice(item.price_cents, menu.currency, ctx.locale)}
    </span>
  );
}

function SoldOut({ ctx }: { ctx: Ctx }) {
  return (
    <span className="dt-menu-soldout" data-testid="menu-soldout">
      {ctx.t("screen.menu.soldOut")}
    </span>
  );
}

/** Allergeni numerati, con il testo per chi usa un lettore di schermo. */
function Allergens({ item, ctx, allergenName, soldOut = true }: { item: MenuItem; ctx: Ctx; allergenName: (n: number) => string; soldOut?: boolean }) {
  const showSold = soldOut && !item.available;
  if (!item.allergens.length && !showSold) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {showSold ? <SoldOut ctx={ctx} /> : null}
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
  );
}

function Photo({ item, section, className, size }: { item: MenuItem; section: Section; className: string; size: number }) {
  return item.photo ? (
    // eslint-disable-next-line @next/next/no-img-element -- foto già ridotta nel telefono del titolare
    <img src={menuFileUrl("menu-photos", item.photo)} alt="" loading="lazy" decoding="async" width={size} height={size} className={`${className} object-cover`} />
  ) : (
    <MenuArtTile icon={section.icon} className={className} />
  );
}

/** Classico elegante: niente immagini, puntini fino al prezzo. */
function ElegantDish({ item, menu, ctx, allergenName }: DishProps) {
  return (
    <li className="dt-menu-elegant" {...dishAttrs(item)}>
      <div className="flex items-baseline gap-2">
        <DishName item={item} ctx={ctx} className="dt-menu-serif dt-break min-w-0 text-lg leading-snug" />
        <span className="dt-menu-dots" aria-hidden="true" />
        <Price item={item} menu={menu} ctx={ctx} />
      </div>
      <Text value={item.description} ctx={ctx} as="p" className="dt-break text-sm italic leading-snug text-[var(--dt-muted)]" />
      <Allergens item={item} ctx={ctx} allergenName={allergenName} />
    </li>
  );
}

/** Icone per categoria: righe pulite, miniatura o disegno della categoria. */
function IconDish({ item, section, menu, ctx, allergenName }: DishProps) {
  return (
    <li className="dt-menu-item" {...dishAttrs(item)}>
      <Photo item={item} section={section} className="dt-menu-photo" size={72} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <DishName item={item} ctx={ctx} className="dt-break min-w-0 font-semibold leading-snug" />
          <Price item={item} menu={menu} ctx={ctx} />
        </div>
        <Text value={item.description} ctx={ctx} as="p" className="dt-break text-sm leading-snug text-[var(--dt-muted)]" />
        <Allergens item={item} ctx={ctx} allergenName={allergenName} />
      </div>
    </li>
  );
}

/** Schede con foto grande, come nelle app di consegna. */
function CardDish({ item, section, menu, ctx, allergenName }: DishProps) {
  return (
    <li className="dt-card overflow-hidden" {...dishAttrs(item)}>
      <div className="relative">
        <Photo item={item} section={section} className="dt-menu-cover" size={640} />
        {!item.available ? (
          <span className="absolute start-3 top-3">
            <SoldOut ctx={ctx} />
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-1 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <DishName item={item} ctx={ctx} className="dt-break min-w-0 text-lg font-semibold leading-snug" />
          <Price item={item} menu={menu} ctx={ctx} />
        </div>
        <Text value={item.description} ctx={ctx} as="p" className="dt-break text-sm leading-snug text-[var(--dt-muted)]" />
        <Allergens item={item} ctx={ctx} allergenName={allergenName} soldOut={false} />
      </div>
    </li>
  );
}

/** Griglia di foto: due per riga; il tocco apre descrizione e allergeni. */
function GridDish({ item, section, menu, ctx, allergenName }: DishProps) {
  const id = `d-${item.id}`;
  return (
    <li {...dishAttrs(item)}>
      <button type="button" popoverTarget={id} className="dt-menu-cell" aria-haspopup="dialog">
        <span className="relative block">
          <Photo item={item} section={section} className="dt-menu-square" size={320} />
          {item.price_cents !== null ? <Price item={item} menu={menu} ctx={ctx} className="dt-menu-tag" /> : null}
          {!item.available ? (
            <span className="absolute start-2 top-2">
              <SoldOut ctx={ctx} />
            </span>
          ) : null}
        </span>
        <DishName item={item} ctx={ctx} className="dt-break mt-1.5 px-0.5 text-start text-sm font-semibold leading-snug" />
      </button>
      <div id={id} popover="auto" role="dialog" aria-labelledby={`${id}-t`} className="dt-menu-pop">
        <Photo item={item} section={section} className="dt-menu-cover" size={640} />
        <div className="flex flex-col gap-2 p-4">
          <div className="flex items-baseline justify-between gap-3" id={`${id}-t`}>
            <DishName item={item} ctx={ctx} className="dt-break min-w-0 text-lg font-bold leading-snug" />
            <Price item={item} menu={menu} ctx={ctx} />
          </div>
          <Text value={item.description} ctx={ctx} as="p" className="dt-break text-sm leading-snug text-[var(--dt-muted)]" />
          <Allergens item={item} ctx={ctx} allergenName={allergenName} />
        </div>
        <button type="button" popoverTarget={id} popoverTargetAction="hide" className="dt-menu-pop-close" aria-label={ctx.t("screen.close")}>
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
    </li>
  );
}
