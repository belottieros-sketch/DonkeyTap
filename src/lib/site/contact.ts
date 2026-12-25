/*
 * Modulo di contatto del sito (fase 5, docs/PIANO-SITO.md): campi e controlli,
 * gli stessi del database (contact_messages). Puro: lo usano la Server Action
 * e i test.
 */

export const CONTACT_TOPICS = ["info", "partner", "licence", "other"] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export const CONTACT_FIELDS = ["name", "email", "topic", "message"] as const;
export type ContactField = (typeof CONTACT_FIELDS)[number];

export type ContactInput = { name: string; email: string; topic: ContactTopic; message: string };
export type ContactErrors = Partial<Record<ContactField | "privacy", "required" | "invalid">>;

const EMAIL = /^[^@\s<>"]{1,64}@[A-Za-z0-9.-]{1,120}\.[A-Za-z]{2,24}$/;

export function parseContactForm(get: (name: string) => string): { data: ContactInput } | { errors: ContactErrors } {
  const value = (name: string) => get(name).trim();
  const errors: ContactErrors = {};
  const need = (field: ContactField, ok: (v: string) => boolean) => {
    const v = value(field);
    if (!v) errors[field] = "required";
    else if (!ok(v)) errors[field] = "invalid";
    return v;
  };
  const name = need("name", (v) => v.length >= 2 && v.length <= 80);
  const email = need("email", (v) => EMAIL.test(v));
  const topic = need("topic", (v) => (CONTACT_TOPICS as readonly string[]).includes(v));
  const message = need("message", (v) => v.length >= 5 && v.length <= 2000);
  if (get("privacy") !== "on") errors.privacy = "required";
  if (Object.keys(errors).length > 0) return { errors };
  return { data: { name, email: email.toLowerCase(), topic: topic as ContactTopic, message } };
}
