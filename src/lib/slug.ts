/**
 * Indirizzi delle pagine (donkeytap.com/{nome}): funzioni pure, senza
 * dipendenze, così il campo del nome nel sito non porta nel telefono del
 * visitatore librerie che non servono (fase 6 del sito, velocità).
 */
export function slugify(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return base.length >= 3 ? base : "";
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){2,39}$/.test(slug);
}
