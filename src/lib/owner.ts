/** Modalità titolare (T6.1): voci di «Per iniziare» e dati del pannello, comuni a server e browser. */

export const CHECK_KEYS = ["logo", "tagline", "tiles", "bar", "wifi", "links", "hours", "published", "qr", "scan"] as const;
export type CheckKey = (typeof CHECK_KEYS)[number];

export type OwnerPanel = {
  id: string;
  name: Record<string, string>;
  default_language: string;
  logo: string | null;
  status: string;
  checklist: { key: CheckKey; done: boolean }[];
  week: { scan: number; taps: number };
  /** Icona Modulo: richieste nuove (pallino sul tasto). */
  requests_new?: number;
};

export type OwnerLabels = {
  open: string;
  title: string;
  close: string;
  start: string;
  week: string;
  edit: string;
  tiles: string;
  stats: string;
  requests: string;
  qr: string;
  pages: string;
  checks: Record<CheckKey, string>;
};

/** Dove porta ogni voce di «Per iniziare». */
export function checkHref(id: string, key: CheckKey): string {
  const base = `/app/p/${id}`;
  switch (key) {
    case "logo":
    case "tagline":
      return `${base}/dati`;
    case "wifi":
      return `${base}/icone/nuova/wifi`;
    case "links":
      return `${base}/icone/nuova`;
    case "published":
      return base;
    case "qr":
    case "scan":
      return `${base}/qr`;
    default:
      return `${base}/icone`;
  }
}

/** Iniziali del nome, per il tasto senza logo. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? "")).toUpperCase() || "·";
}
