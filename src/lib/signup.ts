import { z } from "zod";

import { serverEnv } from "@/lib/env";
import { linktreeUrl } from "@/lib/editor/linktree";
import { isValidSlug } from "@/lib/editor/tiles";
import { isLocale, type Locale } from "@/lib/i18n/config";

/*
 * Registrazione libera dal sito (docs/PIANO-REGISTRAZIONE.md): il nome e
 * l'indirizzo scelti in /crea passano tra i passaggi in un cookie tecnico di
 * 30 minuti; l'indirizzo non si prenota. Turnstile di Cloudflare protegge
 * l'invio del codice via email.
 */

export const SIGNUP_COOKIE = "dt_signup";
export const SIGNUP_MAX_AGE = 30 * 60;
export const TEMPLATE_KEYS = ["restaurant", "rental", "municipality", "person", "business"] as const;

const pendingSchema = z.object({
  template: z.enum(TEMPLATE_KEYS),
  name: z.string().trim().min(1).max(80),
  slug: z.string().refine(isValidSlug),
  lang: z.string().refine(isLocale),
  src: z.string().max(20).optional(),
  cmp: z.string().max(40).optional(),
  linktree: z.string().refine((v) => linktreeUrl(v) === v).optional(),
});

export type PendingSignup = {
  template: (typeof TEMPLATE_KEYS)[number];
  name: string;
  slug: string;
  lang: Locale;
  /** Provenienza della visita (fase 5, docs/PIANO-SITO.md): solo per le statistiche. */
  src?: string;
  cmp?: string;
  /** Pagina Linktree da importare subito dopo la registrazione (T7, L12). */
  linktree?: string;
};

export function readPendingSignup(raw: string | undefined): PendingSignup | null {
  if (!raw) return null;
  try {
    const parsed = pendingSchema.safeParse(JSON.parse(raw));
    return parsed.success ? (parsed.data as PendingSignup) : null;
  } catch {
    return null;
  }
}

export function writePendingSignup(value: PendingSignup): string {
  return JSON.stringify(value);
}

/** Variante libera dell'indirizzo, se nel frattempo qualcuno l'ha preso: nome-2, nome-3… */
export function slugVariant(slug: string, n: number): string {
  const suffix = `-${n}`;
  return `${slug.slice(0, 40 - suffix.length).replace(/-+$/, "")}${suffix}`;
}

/** Chiavi di prova pubbliche di Cloudflare: passano sempre (mai in produzione). */
const TEST_KEYS = { siteKey: "1x00000000000000000000AA", secret: "1x0000000000000000000000000000000AA" };

/**
 * Chiavi di Turnstile, oppure null se la registrazione libera non è possibile
 * (produzione senza chiavi).
 */
export function turnstileKeys(): { siteKey: string; secret: string } | null {
  const env = serverEnv();
  if (env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY) {
    return { siteKey: env.NEXT_PUBLIC_TURNSTILE_SITE_KEY, secret: env.TURNSTILE_SECRET_KEY };
  }
  return env.VERCEL_ENV === "production" ? null : TEST_KEYS;
}

/** Controlla il gettone di Turnstile con Cloudflare. */
export async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  const keys = turnstileKeys();
  if (!keys || !token || token.length > 2048) return false;
  const body = new URLSearchParams({ secret: keys.secret, response: token });
  if (ip) body.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (error) {
    console.error("Turnstile non raggiungibile", error);
    return false;
  }
}

/** Indirizzo di rete di chi scrive: serve solo a contare, il database ne salva un hash giornaliero. */
export function clientNetwork(list: Headers): string {
  return list.get("x-real-ip") ?? list.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
}
