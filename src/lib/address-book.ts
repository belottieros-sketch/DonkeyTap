import { z } from "zod";

import type { LocalizedText } from "@/lib/i18n/config";
import type { OpeningHours } from "@/lib/hours";

/*
 * Rubrica dell'ospite (T5.5, U1): lettura pura di public.get_address_book().
 * Solo campi pubblici delle pagine salvate; mai codici, PIN o password.
 */

const text = z.record(z.string(), z.string()).nullable().catch(null);

const place = z.object({ slug: z.string(), name: text, logo: z.string().nullable().catch(null) });

const entry = z.object({
  slug: z.string(),
  available: z.boolean(),
  type: z.string().optional(),
  name: text,
  tagline: text.optional(),
  logo: z.string().nullable().optional().catch(null),
  opening_hours: z.unknown().optional(),
  timezone: z.string().optional(),
  default_language: z.string().optional(),
  saved_at: z.string(),
  places: z.array(place).catch([]),
});

export type AddressBookPlace = { slug: string; name: LocalizedText; logo: string | null };

export type AddressBookEntry = {
  slug: string;
  available: boolean;
  type: string | null;
  name: LocalizedText;
  tagline: LocalizedText;
  logo: string | null;
  openingHours: OpeningHours | null;
  timezone: string;
  defaultLanguage: string | null;
  savedAt: string;
  places: AddressBookPlace[];
};

export function parseAddressBook(data: unknown): AddressBookEntry[] {
  const list = z.array(z.unknown()).catch([]).parse(data);
  const result: AddressBookEntry[] = [];
  for (const item of list) {
    const parsed = entry.safeParse(item);
    if (!parsed.success) continue;
    const e = parsed.data;
    result.push({
      slug: e.slug,
      available: e.available,
      type: e.type ?? null,
      name: (e.name ?? {}) as LocalizedText,
      tagline: (e.tagline ?? {}) as LocalizedText,
      logo: e.logo ?? null,
      openingHours: (e.opening_hours ?? null) as OpeningHours | null,
      timezone: e.timezone ?? "UTC",
      defaultLanguage: e.default_language ?? null,
      savedAt: e.saved_at,
      places: e.places.map((p) => ({ slug: p.slug, name: (p.name ?? {}) as LocalizedText, logo: p.logo })),
    });
  }
  return result;
}
