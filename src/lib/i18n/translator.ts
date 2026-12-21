import { createTranslator } from "next-intl";

import type { Locale } from "./config";
import type messagesEs from "../../../messages/es.json";

export type Messages = typeof messagesEs;

const loaders: Record<Locale, () => Promise<{ default: Messages }>> = {
  es: () => import("../../../messages/es.json"),
  en: () => import("../../../messages/en.json"),
  it: () => import("../../../messages/it.json"),
  de: () => import("../../../messages/de.json"),
  ru: () => import("../../../messages/ru.json"),
};

/**
 * Traduttore dei testi dell'interfaccia per una lingua. I testi stanno in
 * messages/{lingua}.json; lo spagnolo è il riferimento per le chiavi.
 */
export async function loadMessages(locale: Locale): Promise<Messages> {
  return (await loaders[locale]()).default;
}

export async function getTranslator(locale: Locale) {
  const messages = await loadMessages(locale);
  return createTranslator({ locale, messages });
}

export type Translator = Awaited<ReturnType<typeof getTranslator>>;
