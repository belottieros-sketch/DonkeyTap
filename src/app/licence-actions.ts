"use server";

import { headers } from "next/headers";

import { serverEnv } from "@/lib/env";
import { getTranslator } from "@/lib/i18n/translator";
import { notifyLicenceRequest } from "@/lib/licence-mail";
import { clientNetwork, verifyTurnstile } from "@/lib/signup";
import { parseLicenceForm, type LicenceErrors } from "@/lib/site/licence";
import { readOrigin } from "@/lib/site/origin";
import { SITE_LANGS, type SiteLang } from "@/lib/site/routes";
import { createPublicClient } from "@/lib/supabase/public-client";

export type LicenceState = { done?: boolean; error?: string; fields?: LicenceErrors } | null;

/**
 * Modulo «Richiedi la tua licenza gratuita»: controlli, Turnstile, limiti nel
 * database (submit_license_request), poi l'avviso per email all'admin.
 */
export async function submitLicence(lang: SiteLang, _prev: LicenceState, form: FormData): Promise<LicenceState> {
  const language: SiteLang = (SITE_LANGS as readonly string[]).includes(lang) ? lang : "en";
  const t = await getTranslator(language);
  const parsed = parseLicenceForm((name) => String(form.get(name) ?? ""));
  if ("errors" in parsed) return { fields: parsed.errors };

  const network = clientNetwork(await headers());
  if (!(await verifyTurnstile(String(form.get("turnstile") ?? ""), network))) {
    return { error: t("site.licence.errRobot") };
  }

  const { data } = parsed;
  const origin = readOrigin(form.get("src"), form.get("cmp"));
  const { error } = await createPublicClient().rpc("submit_license_request", {
    p_company: data.company,
    p_address: data.address,
    p_country: data.country,
    p_vat: data.vat,
    p_business: data.business,
    p_pages: data.pages,
    p_contact: data.contact,
    p_email: data.email,
    p_phone: data.phone ?? "",
    p_message: data.message ?? "",
    p_language: language,
    p_client: network,
    p_source: origin.source,
    p_campaign: origin.campaign,
  });
  if (error) {
    if (error.code === "P0429") return { error: t("site.licence.errWait") };
    console.error("Richiesta di licenza:", error.message);
    return { error: t("site.licence.errGeneric") };
  }
  await notifyLicenceRequest(data, language, serverEnv().NEXT_PUBLIC_SITE_URL);
  return { done: true };
}
