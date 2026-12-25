import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

// Un apostrofo subito prima di un segnaposto ({link}) blocca la sostituzione
// nel formato dei messaggi: si vedrebbe «l'{link}» sul sito.
function strings(value: unknown, path: string[] = []): [string, string][] {
  if (typeof value === "string") return [[path.join("."), value]];
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => strings(v, [...path, k]));
  return [];
}

describe("testi dell'interfaccia", () => {
  for (const lang of ["es", "en", "it", "de", "ru"]) {
    it(`${lang}: nessun apostrofo attaccato a un segnaposto`, () => {
      const all = strings(JSON.parse(readFileSync(`messages/${lang}.json`, "utf8")));
      expect(all.filter(([, text]) => /['’]\{/.test(text)).map(([key]) => key)).toEqual([]);
    });
  }
});
