"use server";

import { headers } from "next/headers";

import { sendAdminMail } from "@/lib/admin-mail";
import { serverEnv } from "@/lib/env";
import { getTranslator } from "@/lib/i18n/translator";
import { clientNetwork, verifyTurnstile } from "@/lib/signup";
import { parseContactForm, type ContactErrors } from "@/lib/site/contact";
import { readOrigin } from "@/lib/site/origin";
import { SITE_LANGS, type SiteLang } from "@/lib/site/routes";
import { createPublicClient } from "@/lib/supabase/public-client";

export type ContactState = { done?: boolean; error?: string; fields?: ContactErrors } | null;

/**
 * Modulo di contatto del sito (fase 5): controlli, Turnstile, limiti nel
 * database (submit_contact_message), poi l'avviso per email all'admin. Il
 * messaggio resta comunque in Admin → Messaggi.
 */
export async function submitContact(lang: SiteLang, _prev: ContactState, form: FormData): Promise<ContactState> {
  const language: SiteLang = (SITE_LANGS as readonly string[]).includes(lang) ? lang : "en";
  const t = await getTranslator(language);
  const parsed = parseContactForm((name) => String(form.get(name) ?? ""));
  if ("errors" in parsed) return { fields: parsed.errors };

  const network = clientNetwork(await headers());
  if (!(await verifyTurnstile(String(form.get("turnstile") ?? ""), network))) {
    return { error: t("site.contactForm.errRobot") };
  }

  const { data } = parsed;
  const origin = readOrigin(form.get("src"), form.get("cmp"));
  const { error } = await createPublicClient().rpc("submit_contact_message", {
    p_name: data.name,
    p_email: data.email,
    p_topic: data.topic,
    p_message: data.message,
    p_language: language,
    p_client: network,
    p_source: origin.source,
    p_campaign: origin.campaign,
  });
  if (error) {
    if (error.code === "P0429") return { error: t("site.contactForm.errWait") };
    console.error("Messaggio dal sito:", error.message);
    return { error: t("site.contactForm.errGeneric") };
  }
  await sendAdminMail({
    subject: `Messaggio dal sito (${data.topic}): ${data.name}`,
    replyTo: data.email,
    text: [
      `Nuovo messaggio dal sito (${language}, da: ${origin.source}${origin.campaign ? ` / ${origin.campaign}` : ""}).`,
      "",
      `Nome: ${data.name}`,
      `Email: ${data.email}`,
      `Argomento: ${data.topic}`,
      "",
      data.message,
      "",
      `Tutti i messaggi: ${serverEnv().NEXT_PUBLIC_SITE_URL}/app/admin/messaggi`,
    ].join("\n"),
  });
  return { done: true };
}
