import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

import { serverEnv } from "@/lib/env";

/**
 * Icona Modulo: l'email di avviso del titolare passa per il visitatore solo
 * cifrata (submit_form restituisce `notify_sealed`), così il server può
 * avvisare il titolare senza che il suo indirizzo sia leggibile da chi chiama
 * le API. AES-256-GCM con la chiave FORM_NOTIFY_SECRET; senza chiave niente
 * avvisi per email (le richieste restano nell'editor).
 */
function key(): Buffer | null {
  const secret = serverEnv().FORM_NOTIFY_SECRET;
  return secret ? createHash("sha256").update(`donkeytap-form-notify|${secret}`).digest() : null;
}

export function canSeal(): boolean {
  return key() !== null;
}

export function seal(value: string): string | null {
  const k = key();
  if (!k) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k, iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `v1.${Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url")}`;
}

export function unseal(sealed: string | null | undefined): string | null {
  const k = key();
  if (!k || !sealed?.startsWith("v1.")) return null;
  try {
    const raw = Buffer.from(sealed.slice(3), "base64url");
    const decipher = createDecipheriv("aes-256-gcm", k, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
