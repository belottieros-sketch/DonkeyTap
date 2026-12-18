import { describe, expect, it } from "vitest";

import { localized, parseAcceptLanguage, pickLocale } from "@/lib/i18n/config";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import es from "../../messages/es.json";
import it_ from "../../messages/it.json";
import ru from "../../messages/ru.json";

function keys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k)).sort();
}

describe("lingue (es, en, it, de, ru)", () => {
  it("legge Accept-Language con pesi e varianti regionali", () => {
    expect(parseAcceptLanguage("de-CH,de;q=0.9,en;q=0.8")).toEqual(["de", "en"]);
    expect(parseAcceptLanguage("fr-FR,fr;q=0.9,ru;q=0.5,it;q=0.7")).toEqual(["it", "ru"]);
    expect(parseAcceptLanguage("")).toEqual([]);
    expect(parseAcceptLanguage("*;q=0.5,xx")).toEqual([]);
  });

  it("sceglie la lingua: indirizzo, poi cookie, poi browser, poi profilo", () => {
    expect(pickLocale({ query: "ru", cookie: "it", acceptLanguage: "de", fallback: "en" })).toBe("ru");
    expect(pickLocale({ query: "xx", cookie: "it", acceptLanguage: "de", fallback: "en" })).toBe("it");
    expect(pickLocale({ cookie: "zz", acceptLanguage: "de-AT", fallback: "en" })).toBe("de");
    expect(pickLocale({ acceptLanguage: "fr", fallback: "en" })).toBe("en");
    expect(pickLocale({})).toBe("es");
  });

  it("contenuto mancante: lingua predefinita del profilo, poi la prima disponibile", () => {
    const name = { es: "Hola", it: "Ciao" };
    expect(localized(name, "it", "es")).toEqual({ text: "Ciao", lang: "it" });
    expect(localized(name, "ru", "es")).toEqual({ text: "Hola", lang: "es" });
    expect(localized({ de: "Hallo" }, "ru", "es")).toEqual({ text: "Hallo", lang: "de" });
    expect(localized({}, "ru", "es")).toBeNull();
  });

  it("i file di traduzione hanno tutti le stesse chiavi e nessun testo vuoto", () => {
    const reference = keys(es);
    for (const messages of [en, it_, de, ru]) {
      expect(keys(messages)).toEqual(reference);
    }
    for (const messages of [es, en, it_, de, ru]) {
      for (const section of Object.values(messages)) {
        for (const text of Object.values(section)) expect(String(text).trim()).not.toBe("");
      }
    }
  });
});
