import "server-only";

import { serverEnv } from "@/lib/env";
import type { LicenceInput } from "@/lib/site/licence";

/**
 * Avviso per email all'admin di una nuova richiesta di licenza, con Resend
 * (lo stesso servizio dei codici di accesso), senza librerie in più. Chiave e
 * destinatario solo nelle variabili d'ambiente: senza, nessun avviso (la
 * richiesta resta comunque in Admin → Licenze). Un errore non blocca mai la
 * richiesta.
 */
export async function notifyLicenceRequest(data: LicenceInput, language: string, appUrl: string): Promise<void> {
  const { RESEND_API_KEY: key, LICENCE_NOTIFY_TO: to } = serverEnv();
  if (!key || !to) return;
  const lines = [
    `Nuova richiesta di licenza gratuita (${language}).`,
    "",
    `Ragione sociale: ${data.company}`,
    `Indirizzo: ${data.address} (${data.country})`,
    `P.IVA: ${data.vat}`,
    `Attività: ${data.business}`,
    `Pagine: ${data.pages}`,
    `Referente: ${data.contact}`,
    `Email: ${data.email}`,
    `Telefono: ${data.phone ?? "-"}`,
    data.message ? `\nMessaggio:\n${data.message}` : "",
    "",
    `Approva o rifiuta: ${appUrl}/app/admin/licenze`,
  ];
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "DonkeyTap <accesso@donkeytap.com>",
        to: [to],
        reply_to: data.email,
        subject: `Richiesta di licenza: ${data.company}`.slice(0, 150),
        text: lines.join("\n"),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error("Avviso licenza non inviato:", res.status);
  } catch (error) {
    console.error("Avviso licenza non inviato", error);
  }
}
