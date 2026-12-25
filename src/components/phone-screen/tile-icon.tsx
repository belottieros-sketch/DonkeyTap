import {
  Bed,
  Recycle,
  House,
  Briefcase,
  CalendarCheck,
  ClipboardList,
  Camera,
  Circle,
  Clock,
  Compass,
  Contact,
  Cross,
  FileText,
  Folder,
  Globe,
  Images,
  KeyRound,
  Landmark,
  Link,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Phone,
  PhoneCall,
  ScrollText,
  Share2,
  ShoppingBag,
  Siren,
  Star,
  Sun,
  UserPlus,
  Utensils,
  WashingMachine,
  Wifi,
  type LucideIcon,
} from "lucide-react";

/**
 * Icone nostre (nomi salvati in tiles.icon): simboli generici di lucide-react,
 * niente loghi di terzi né icone Apple. Stile Vetro (docs/PIANO-GRAFICA.md,
 * decisione 8): piatte, con un gradiente di colore per icona.
 * Aggiungere qui un simbolo lo rende disponibile a tutti i profili.
 */
export const TILE_ICONS: Record<string, LucideIcon> = {
  bed: Bed,
  briefcase: Briefcase,
  "calendar-check": CalendarCheck,
  camera: Camera,
  "clipboard-list": ClipboardList,
  folder: Folder,
  clock: Clock,
  compass: Compass,
  contact: Contact,
  "file-text": FileText,
  globe: Globe,
  house: House,
  images: Images,
  "key-round": KeyRound,
  landmark: Landmark,
  link: Link,
  "log-out": LogOut,
  mail: Mail,
  "map-pin": MapPin,
  megaphone: Megaphone,
  "message-circle": MessageCircle,
  "message-square": MessageSquare,
  phone: Phone,
  "phone-call": PhoneCall,
  pharmacy: Cross,
  recycle: Recycle,
  "scroll-text": ScrollText,
  "share-2": Share2,
  "shopping-bag": ShoppingBag,
  siren: Siren,
  star: Star,
  sun: Sun,
  "user-plus": UserPlus,
  utensils: Utensils,
  "washing-machine": WashingMachine,
  wifi: Wifi,
};

/** Gradienti delle icone nostre: [inizio, fine], dall'alto a sinistra. */
const GRADIENTS = {
  warm: ["#ff7a3d", "#e8175d"],
  violet: ["#a855f7", "#ec4899"],
  green: ["#16a34a", "#0d9488"],
  blue: ["#3b82f6", "#6366f1"],
  wifi: ["#3b82f6", "#8b5cf6"],
  teal: ["#0891b2", "#3b82f6"],
  sunset: ["#f97316", "#db2777"],
  red: ["#ef4444", "#f59e0b"],
  indigo: ["#8b5cf6", "#6366f1"],
  slate: ["#64748b", "#334155"],
  pharmacy: ["#22c55e", "#15803d"],
} as const;

type GradientKey = keyof typeof GRADIENTS;

const ICON_GRADIENT: Record<string, GradientKey> = {
  utensils: "warm",
  "shopping-bag": "warm",
  star: "warm",
  sun: "warm",
  "calendar-check": "violet",
  "scroll-text": "violet",
  "key-round": "violet",
  "log-out": "violet",
  phone: "green",
  "phone-call": "green",
  "message-circle": "green",
  "message-square": "green",
  "washing-machine": "teal",
  mail: "blue",
  briefcase: "blue",
  "file-text": "blue",
  clock: "blue",
  wifi: "wifi",
  globe: "teal",
  compass: "teal",
  landmark: "teal",
  images: "sunset",
  bed: "sunset",
  camera: "sunset",
  folder: "blue",
  "map-pin": "red",
  siren: "red",
  megaphone: "red",
  contact: "indigo",
  "user-plus": "indigo",
  "clipboard-list": "indigo",
  "share-2": "indigo",
  link: "slate",
  house: "slate",
  pharmacy: "pharmacy",
  recycle: "green",
};

/**
 * Icone piene invece che a tratto. La croce della farmacia è il simbolo
 * generico (croce greca verde), non il logo di un ente; sempre verde: una
 * croce rossa non si usa, è un emblema protetto.
 */
const FILLED = new Set(["pharmacy"]);

const gradientId = (key: GradientKey) => `dt-g-${key}`;

/**
 * Definizioni dei gradienti, una volta per pagina. Le icone le richiamano con
 * stroke="url(#dt-g-…)": un solo blocco invece di uno per icona.
 */
export function TileGradients() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <defs>
        {(Object.keys(GRADIENTS) as GradientKey[]).map((key) => (
          <linearGradient key={key} id={gradientId(key)} gradientUnits="userSpaceOnUse" x1="3" y1="2" x2="21" y2="22">
            <stop offset="0" stopColor={GRADIENTS[key][0]} />
            <stop offset="1" stopColor={GRADIENTS[key][1]} />
          </linearGradient>
        ))}
      </defs>
    </svg>
  );
}

/** Icona nostra; colorata con il suo gradiente se `colored`, altrimenti nel colore del testo. */
export function TileIcon({ name, className, colored = false }: { name: string; className?: string; colored?: boolean }) {
  const Icon = TILE_ICONS[name] ?? Circle;
  const stroke = colored ? `url(#${gradientId(ICON_GRADIENT[name] ?? "slate")})` : undefined;
  const fill = FILLED.has(name) ? (stroke ?? "currentColor") : undefined;
  return (
    <Icon
      aria-hidden="true"
      className={className}
      strokeWidth={colored ? 2.3 : 2}
      {...(stroke ? { stroke } : {})}
      {...(fill ? { fill } : {})}
    />
  );
}
