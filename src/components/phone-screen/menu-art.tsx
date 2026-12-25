import {
  Baby,
  Beef,
  Beer,
  CakeSlice,
  Coffee,
  CookingPot,
  Croissant,
  CupSoda,
  EggFried,
  Fish,
  Ham,
  Hamburger,
  IceCreamCone,
  Martini,
  Pizza,
  Salad,
  Sandwich,
  Shrimp,
  Soup,
  Utensils,
  UtensilsCrossed,
  Vegan,
  Wine,
  Amphora,
  type LucideIcon,
} from "lucide-react";

/*
 * Disegni delle categorie del menù (menu_categories.icon): piatti, a colori,
 * nello stesso stile delle icone della schermata. Servono quando un piatto
 * non ha la foto e accanto al nome delle sezioni. Le chiavi stanno nel
 * database; una chiave sconosciuta mostra le posate.
 */

type Art = { Icon: LucideIcon; from: string; to: string };

const ART: Record<string, Art> = {
  pizza: { Icon: Pizza, from: "#fdba74", to: "#ef4444" },
  pasta: { Icon: CookingPot, from: "#fcd34d", to: "#f97316" },
  seafood: { Icon: Shrimp, from: "#fda4af", to: "#f43f5e" },
  fish: { Icon: Fish, from: "#67e8f9", to: "#3b82f6" },
  meat: { Icon: Beef, from: "#fca5a5", to: "#b91c1c" },
  burger: { Icon: Hamburger, from: "#fcd34d", to: "#b45309" },
  sandwich: { Icon: Sandwich, from: "#fde68a", to: "#d97706" },
  soup: { Icon: Soup, from: "#fdba74", to: "#c2410c" },
  salad: { Icon: Salad, from: "#86efac", to: "#16a34a" },
  tapas: { Icon: Ham, from: "#fca5a5", to: "#ea580c" },
  starter: { Icon: UtensilsCrossed, from: "#6ee7b7", to: "#0d9488" },
  breakfast: { Icon: EggFried, from: "#fef08a", to: "#f59e0b" },
  bakery: { Icon: Croissant, from: "#fde68a", to: "#ca8a04" },
  dessert: { Icon: IceCreamCone, from: "#f9a8d4", to: "#a855f7" },
  cake: { Icon: CakeSlice, from: "#f9a8d4", to: "#db2777" },
  coffee: { Icon: Coffee, from: "#d6b38a", to: "#78350f" },
  cocktail: { Icon: Martini, from: "#a5b4fc", to: "#7c3aed" },
  spirits: { Icon: Amphora, from: "#fcd34d", to: "#92400e" },
  wine: { Icon: Wine, from: "#f0abfc", to: "#9f1239" },
  beer: { Icon: Beer, from: "#fde047", to: "#d97706" },
  drink: { Icon: CupSoda, from: "#7dd3fc", to: "#0284c7" },
  vegan: { Icon: Vegan, from: "#bef264", to: "#15803d" },
  kids: { Icon: Baby, from: "#93c5fd", to: "#6366f1" },
  other: { Icon: Utensils, from: "#cbd5e1", to: "#475569" },
};

const art = (icon: string) => ART[icon] ?? ART.other;

/** Gradienti dei disegni, una volta per menù. */
export function MenuArtGradients() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <defs>
        {Object.entries(ART).map(([key, a]) => (
          <linearGradient key={key} id={`dt-m-${key}`} gradientUnits="userSpaceOnUse" x1="3" y1="2" x2="21" y2="22">
            <stop offset="0" stopColor={a.from} />
            <stop offset="1" stopColor={a.to} />
          </linearGradient>
        ))}
      </defs>
    </svg>
  );
}

/** Disegno a tratto colorato (accanto ai nomi, nei riquadri chiari). */
export function MenuGlyph({ icon, className }: { icon: string; className?: string }) {
  const key = ART[icon] ? icon : "other";
  const { Icon } = art(key);
  return <Icon aria-hidden="true" className={className} strokeWidth={2.2} stroke={`url(#dt-m-${key})`} />;
}

/** Riquadro pieno al posto della foto: fondo colorato e disegno bianco. */
export function MenuArtTile({ icon, className }: { icon: string; className?: string }) {
  const { Icon, from, to } = art(icon);
  return (
    <span aria-hidden="true" className={`dt-menu-art ${className ?? ""}`} style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }}>
      <Icon className="dt-menu-art-icon" strokeWidth={1.8} />
    </span>
  );
}
