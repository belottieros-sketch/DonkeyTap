import "server-only";

import { sendAdminMail } from "@/lib/admin-mail";
import type { LicenceInput } from "@/lib/site/licence";

/** Avviso per email all'admin di una nuova richiesta di licenza (src/lib/admin-mail.ts). */
export async function notifyLicenceRequest(data: LicenceInput, language: string, appUrl: string): Promise<void> {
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
  await sendAdminMail({ subject: `Richiesta di licenza: ${data.company}`, text: lines.join("\n"), replyTo: data.email });
}
