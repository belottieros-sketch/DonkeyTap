/* Area partner e bozze regalo (T6): lettura dei risultati del database. */

export type PartnerClient = { name: string; source: "code" | "link" | "gift"; createdAt: string };
export type MyPartner = { kind: string; code: string; active: boolean; canCreateGifts: boolean; clients: PartnerClient[] };
export type GiftStatus = "pending" | "expired" | "redeemed";
export type GiftDraft = {
  organizationId: string;
  name: string;
  status: GiftStatus;
  expiresAt: string;
  redeemedAt: string | null;
  createdAt: string;
  profiles: number;
};

const rec = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
const sources = new Set(["code", "link", "gift"]);
const statuses = new Set(["pending", "expired", "redeemed"]);

export function parseMyPartner(raw: unknown): MyPartner | null {
  if (!raw || typeof raw !== "object") return null;
  const r = rec(raw);
  if (typeof r.code !== "string") return null;
  return {
    kind: String(r.kind ?? "referrer"),
    code: r.code,
    active: r.active === true,
    canCreateGifts: r.can_create_gifts === true,
    clients: (Array.isArray(r.clients) ? r.clients : []).map((c) => {
      const x = rec(c);
      const source = String(x.source);
      return {
        name: String(x.name ?? ""),
        source: (sources.has(source) ? source : "code") as PartnerClient["source"],
        createdAt: String(x.created_at ?? ""),
      };
    }),
  };
}

export function parseGiftDrafts(raw: unknown): GiftDraft[] {
  return (Array.isArray(raw) ? raw : []).map((g) => {
    const x = rec(g);
    const status = String(x.status);
    return {
      organizationId: String(x.organization_id ?? ""),
      name: String(x.name ?? ""),
      status: (statuses.has(status) ? status : "pending") as GiftStatus,
      expiresAt: String(x.expires_at ?? ""),
      redeemedAt: typeof x.redeemed_at === "string" ? x.redeemed_at : null,
      createdAt: String(x.created_at ?? ""),
      profiles: Number(x.profiles) || 0,
    };
  });
}

/**
 * Codice regalo ripulito (T6): il link arriva spesso in un messaggio che finisce
 * con un punto o tra virgolette. Toglie spazi e punteggiatura ai bordi, porta in
 * maiuscolo e tiene solo lettere, cifre e trattini; al massimo 20 caratteri.
 */
export function normalizeGiftCode(raw: string): string {
  let text = raw;
  try {
    text = decodeURIComponent(raw);
  } catch {
    // Codifica non valida: si usa il testo così com'è.
  }
  return text
    .trim()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 20);
}
