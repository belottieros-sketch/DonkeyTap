import "server-only";

import { serverEnv } from "@/lib/env";

/**
 * Avviso per email all'admin (richieste di licenza, messaggi dal sito) con
 * Resend, lo stesso servizio dei codici di accesso, senza librerie in più.
 * Chiave e destinatario solo nelle variabili d'ambiente (RESEND_API_KEY,
 * LICENCE_NOTIFY_TO): senza, nessun avviso e tutto resta comunque in Admin.
 * Un errore non blocca mai la richiesta.
 */
export async function sendAdminMail({ subject, text, replyTo }: { subject: string; text: string; replyTo?: string }): Promise<void> {
  const { RESEND_API_KEY: key, LICENCE_NOTIFY_TO: to } = serverEnv();
  if (!key || !to) return;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "DonkeyTap <accesso@donkeytap.com>",
        to: [to],
        ...(replyTo ? { reply_to: replyTo } : {}),
        subject: subject.slice(0, 150),
        text,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error("Avviso all'admin non inviato:", res.status);
  } catch (error) {
    console.error("Avviso all'admin non inviato", error);
  }
}
