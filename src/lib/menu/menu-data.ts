import { z } from "zod";

import { isLocale, type LocalizedText } from "@/lib/i18n/config";
import { publicEnv } from "@/lib/env";

/*
 * Menù di un'icona (T4): risposta di get_public_menu / get_preview_menu.
 * Logica pura: schemi, tipi, prezzo nella valuta dell'organizzazione.
 */

/** Aspetti del menù tra cui sceglie il titolare (menus.style). */
export const MENU_STYLES = ["elegant", "icons", "cards", "grid"] as const;
export type MenuStyle = (typeof MENU_STYLES)[number];

const localizedText = z.record(z.string(), z.string()).transform((value) => {
  const out: LocalizedText = {};
  for (const [lang, text] of Object.entries(value)) if (isLocale(lang) && text) out[lang] = text;
  return out;
});

const filePath = (ext: string) => new RegExp(`^[0-9a-f-]{36}/[a-z0-9-]{1,60}\\.(${ext})$`);

const okSchema = z.object({
  status: z.literal("ok"),
  currency: z.string().regex(/^[A-Z]{3}$/),
  style: z.enum(MENU_STYLES).catch("icons"),
  note: localizedText,
  pdf: z.string().regex(filePath("pdf")).nullable(),
  allergens: z.array(z.object({ number: z.number().int().min(1).max(14), key: z.string(), names: localizedText })),
  sections: z.array(
    z.object({
      id: z.string().uuid(),
      name: localizedText,
      icon: z.string().regex(/^[a-z_]{2,20}$/).catch("other"),
      items: z.array(
        z.object({
          id: z.string().uuid(),
          name: localizedText,
          description: localizedText,
          price_cents: z.number().int().nonnegative().nullable(),
          allergens: z.array(z.number().int().min(1).max(14)),
          available: z.boolean(),
          photo: z.string().regex(filePath("webp|jpg|png")).nullable(),
        }),
      ),
    }),
  ),
});

export type PublicMenu = z.infer<typeof okSchema>;
export type MenuItem = PublicMenu["sections"][number]["items"][number];

export function parsePublicMenu(data: unknown): PublicMenu | null {
  if ((data as { status?: string } | null)?.status !== "ok") return null;
  const parsed = okSchema.safeParse(data);
  if (!parsed.success) {
    console.error("Menù non valido", parsed.error.issues);
    return null;
  }
  return parsed.data;
}

/** Prezzo nella valuta dell'organizzazione e nel formato della lingua del visitatore. */
export function formatPrice(cents: number, currency: string, locale: string): string {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/** Indirizzo pubblico di un file del menù (foto o PDF) nello Storage. */
export function menuFileUrl(bucket: "menu-photos" | "menu-files", path: string): string {
  return `${publicEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}

/** Allergeni presenti nel menù, per la legenda e il filtro. */
export function usedAllergens(menu: PublicMenu): PublicMenu["allergens"] {
  const used = new Set(menu.sections.flatMap((s) => s.items.flatMap((i) => i.allergens)));
  return menu.allergens.filter((a) => used.has(a.number));
}
