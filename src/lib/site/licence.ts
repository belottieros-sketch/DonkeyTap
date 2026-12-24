/*
 * Richiesta di licenza gratuita (decisioni di Eros del 2026-12-24): campi del
 * modulo e controlli, gli stessi del database (license_requests). Puro: lo
 * usano la Server Action e i test.
 */

export const BUSINESS_TYPES = ["restaurant", "rental", "town_hall", "company", "other"] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

/** Paesi proposti nel modulo (i nomi li scrive il browser nella lingua di chi guarda). */
export const LICENCE_COUNTRIES = ["ES", "IT", "CH", "DE", "AT", "FR", "PT", "GB", "IE", "NL", "BE", "LU"] as const;

export const LICENCE_FIELDS = ["company", "address", "country", "vat", "business", "pages", "contact", "email", "phone", "message"] as const;
export type LicenceField = (typeof LICENCE_FIELDS)[number];

export type LicenceInput = {
  company: string;
  address: string;
  country: string;
  vat: string;
  business: BusinessType;
  pages: number;
  contact: string;
  email: string;
  phone: string | null;
  message: string | null;
};

export type LicenceErrors = Partial<Record<LicenceField | "privacy", "required" | "invalid">>;

const EMAIL = /^[^@\s<>"]{1,64}@[A-Za-z0-9.-]{1,120}\.[A-Za-z]{2,24}$/;
const VAT = /^[A-Za-z0-9 .\-/]{4,30}$/;
const PHONE = /^[0-9 +().-]{5,30}$/;

/** Legge e controlla il modulo: i dati puliti oppure l'errore di ogni campo. */
export function parseLicenceForm(get: (name: string) => string): { data: LicenceInput } | { errors: LicenceErrors } {
  const value = (name: string) => get(name).trim();
  const errors: LicenceErrors = {};
  const need = (field: LicenceField, ok: (v: string) => boolean) => {
    const v = value(field);
    if (!v) errors[field] = "required";
    else if (!ok(v)) errors[field] = "invalid";
    return v;
  };
  const company = need("company", (v) => v.length >= 2 && v.length <= 160);
  const address = need("address", (v) => v.length >= 5 && v.length <= 300);
  const country = need("country", (v) => /^[A-Z]{2}$/.test(v));
  const vat = need("vat", (v) => VAT.test(v));
  const business = need("business", (v) => (BUSINESS_TYPES as readonly string[]).includes(v));
  const pagesRaw = need("pages", (v) => /^\d{1,4}$/.test(v) && Number(v) >= 1 && Number(v) <= 1000);
  const contact = need("contact", (v) => v.length >= 2 && v.length <= 120);
  const email = need("email", (v) => EMAIL.test(v));
  const phone = value("phone");
  if (phone && !PHONE.test(phone)) errors.phone = "invalid";
  const message = value("message");
  if (message.length > 1000) errors.message = "invalid";
  if (get("privacy") !== "on") errors.privacy = "required";
  if (Object.keys(errors).length > 0) return { errors };
  return {
    data: {
      company,
      address,
      country,
      vat,
      business: business as BusinessType,
      pages: Number(pagesRaw),
      contact,
      email: email.toLowerCase(),
      phone: phone || null,
      message: message || null,
    },
  };
}

/** Licenze ancora libere (mai sotto zero). */
export function licencesLeft(counter: { total: number; given: number }): number {
  return Math.max(0, counter.total - counter.given);
}
