/*
 * Piani e prezzi del sito (decisione di Eros del 2026-12-24): i valori stanno
 * nel database (`plans`, `plan_prices`, si cambiano dall'admin); qui solo la
 * lettura sicura e il formato. Prezzi in centesimi al mese, IVA esclusa.
 */

export type PlanPrice = { currency: string; yearly: number; monthly: number };
export type Plan = {
  key: string;
  /** Pagine comprese; null = nessun limite (Enterprise). */
  maxProfiles: number | null;
  contactOnly: boolean;
  prices: PlanPrice[];
};

/** Piani con testi nel sito: un piano nuovo nel database va aggiunto anche ai testi. */
export const KNOWN_PLANS = ["free", "pro", "business", "enterprise"] as const;
export type KnownPlan = (typeof KNOWN_PLANS)[number];

export function isKnownPlan(key: string): key is KnownPlan {
  return (KNOWN_PLANS as readonly string[]).includes(key);
}

const isCents = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 10_000_000;

/** Dal JSON di `get_public_plans` ai piani: scarta ciò che non torna, mai un'eccezione. */
export function parsePlans(data: unknown): Plan[] {
  if (!Array.isArray(data)) return [];
  const plans: Plan[] = [];
  for (const raw of data) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    if (typeof row.key !== "string" || !isKnownPlan(row.key)) continue;
    const max = row.maxProfiles;
    const prices: PlanPrice[] = [];
    if (Array.isArray(row.prices)) {
      for (const p of row.prices) {
        if (!p || typeof p !== "object") continue;
        const price = p as Record<string, unknown>;
        if (typeof price.currency !== "string" || !/^[A-Z]{3}$/.test(price.currency)) continue;
        if (!isCents(price.yearly) || !isCents(price.monthly)) continue;
        prices.push({ currency: price.currency, yearly: price.yearly, monthly: price.monthly });
      }
    }
    plans.push({
      key: row.key,
      maxProfiles: typeof max === "number" && Number.isInteger(max) && max > 0 ? max : null,
      contactOnly: row.contactOnly === true,
      prices,
    });
  }
  return plans;
}

/** Valute in cui c'è almeno un prezzo, nell'ordine: EUR prima, poi alfabetico. */
export function planCurrencies(plans: Plan[]): string[] {
  const set = new Set(plans.flatMap((plan) => plan.prices.map((price) => price.currency)));
  return [...set].sort((a, b) => (a === "EUR" ? -1 : b === "EUR" ? 1 : a.localeCompare(b)));
}

/** «10 €», «12,50 €», «CHF 10»: niente decimali se il prezzo è intero. */
export function formatPrice(cents: number, currency: string, lang: string): string {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat(lang, {
    style: "currency",
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/** Il risparmio più alto pagando l'anno, in percentuale intera (0 se nessuno). */
export function bestYearlySaving(plans: Plan[], currency: string): number {
  let best = 0;
  for (const plan of plans) {
    const price = plan.prices.find((p) => p.currency === currency);
    if (!price || price.monthly <= 0 || price.yearly >= price.monthly) continue;
    best = Math.max(best, Math.round(((price.monthly - price.yearly) / price.monthly) * 100));
  }
  return best;
}
