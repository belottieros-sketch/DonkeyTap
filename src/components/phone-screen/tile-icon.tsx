import {
  Briefcase,
  CalendarCheck,
  Camera,
  Circle,
  Compass,
  FileText,
  Globe,
  KeyRound,
  Landmark,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  PhoneCall,
  ScrollText,
  ShoppingBag,
  Siren,
  Star,
  Sun,
  Utensils,
  WashingMachine,
  type LucideIcon,
} from "lucide-react";

/**
 * Icone disponibili per le icone dei profili (nomi salvati in tiles.icon).
 * Simboli generici di lucide-react: niente loghi di terzi né icone Apple.
 * Aggiungere qui un simbolo lo rende disponibile a tutti i profili.
 */
export const TILE_ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase,
  "calendar-check": CalendarCheck,
  camera: Camera,
  compass: Compass,
  "file-text": FileText,
  globe: Globe,
  "key-round": KeyRound,
  landmark: Landmark,
  "log-out": LogOut,
  mail: Mail,
  "map-pin": MapPin,
  megaphone: Megaphone,
  "message-circle": MessageCircle,
  phone: Phone,
  "phone-call": PhoneCall,
  "scroll-text": ScrollText,
  "shopping-bag": ShoppingBag,
  siren: Siren,
  star: Star,
  sun: Sun,
  utensils: Utensils,
  "washing-machine": WashingMachine,
};

export function TileIcon({ name, className }: { name: string; className?: string }) {
  const Icon = TILE_ICONS[name] ?? Circle;
  return <Icon aria-hidden="true" className={className} strokeWidth={2} />;
}
