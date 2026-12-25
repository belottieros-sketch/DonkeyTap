import "server-only";

import { serverEnv } from "@/lib/env";

/**
 * Email dell'icona Modulo con Resend (stesso servizio degli altri avvisi, senza
 * librerie): l'avviso al titolare e la copia al visitatore. Senza
 * RESEND_API_KEY non parte nulla; un errore non blocca mai la richiesta.
 */
export async function sendFormMail({ to, subject, text, replyTo }: { to: string; subject: string; text: string; replyTo?: string }): Promise<boolean> {
  const key = serverEnv().RESEND_API_KEY;
  if (!key) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "DonkeyTap <accesso@donkeytap.com>",
        to: [to],
        ...(replyTo ? { reply_to: replyTo } : {}),
        subject: subject.replace(/[\r\n]+/g, " ").slice(0, 150),
        text,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error("Email del modulo non inviata:", res.status);
    return res.ok;
  } catch (error) {
    console.error("Email del modulo non inviata", error);
    return false;
  }
}
