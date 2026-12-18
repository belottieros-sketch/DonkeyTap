import { describe, expect, it } from "vitest";

import { parseEnv, schemas } from "@/lib/env";
import { appVersion } from "@/lib/version";

const valid = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321/",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_0123456789abcdef",
  NEXT_PUBLIC_SITE_URL: "https://prova.example.com",
  QR_BASE_URL: "https://donkeytap.com/",
};

describe("variabili d'ambiente", () => {
  it("accetta una configurazione completa e toglie la barra finale", () => {
    const env = parseEnv(schemas.serverSchema, valid);
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe("http://127.0.0.1:54321");
    expect(env.QR_BASE_URL).toBe("https://donkeytap.com");
  });

  it("si ferma con un messaggio che nomina la variabile mancante", () => {
    const withoutQr: Record<string, string | undefined> = { ...valid, QR_BASE_URL: undefined };
    expect(() => parseEnv(schemas.serverSchema, withoutQr)).toThrow(/QR_BASE_URL/);
  });

  it("rifiuta indirizzi che non sono http o https", () => {
    expect(() =>
      parseEnv(schemas.serverSchema, { ...valid, QR_BASE_URL: "javascript:alert(1)" }),
    ).toThrow(/QR_BASE_URL/);
  });
});

describe("versione", () => {
  it("aggiunge il commit quando è disponibile", () => {
    expect(appVersion("0123456789abcdef")).toMatch(/^\d+\.\d+\.\d+\+0123456$/);
  });

  it("mostra solo la versione senza commit", () => {
    expect(appVersion("")).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
