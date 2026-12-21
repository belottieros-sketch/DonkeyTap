import { describe, expect, it } from "vitest";
import type { PublicTile } from "@/lib/screen-data";
import {
  eventKindOf,
  isBot,
  isEventKind,
  isFinalQrBase,
  isQrCode,
  qrDestination,
  qrUrl,
  shortQrAddress,
} from "@/lib/qr";
import { CARD_SIZE, cardLayout, cardSvg, qrMatrix, qrSvg, wrap } from "@/lib/qr-card";

// T3: QR permanente; R5: conteggio senza dati identificativi.

describe("codici QR (T3)", () => {
  it("accetta 8 caratteri dell'alfabeto senza lettere ambigue", () => {
    expect(isQrCode("ab3k9mzq")).toBe(true);
    expect(isQrCode("AB3K9MZQ")).toBe(true);
    expect(isQrCode("ab3k9mz")).toBe(false);
    expect(isQrCode("ab3k9mzq1")).toBe(false);
    expect(isQrCode("ab0k9mzq")).toBe(false); // 0
    expect(isQrCode("abik9mzq")).toBe(false); // i
    expect(isQrCode("ablk9mzq")).toBe(false); // l
    expect(isQrCode("ab-k9mzq")).toBe(false);
  });

  it("costruisce l'indirizzo stampato e quello breve", () => {
    expect(qrUrl("https://donkeytap.com/", "ab3k9mzq")).toBe("https://donkeytap.com/q/ab3k9mzq");
    expect(shortQrAddress("https://donkeytap.ch", "ab3k9mzq")).toBe("donkeytap.ch/q/ab3k9mzq");
  });

  it("considera definitivi solo i domini veri (niente QR di prova stampati)", () => {
    expect(isFinalQrBase("https://donkeytap.com")).toBe(true);
    expect(isFinalQrBase("https://donkeytap.ch")).toBe(true);
    expect(isFinalQrBase("https://donkeytap.vercel.app")).toBe(false);
    expect(isFinalQrBase("http://localhost:3000")).toBe(false);
    expect(isFinalQrBase("http://127.0.0.1:3100")).toBe(false);
    expect(isFinalQrBase("non un indirizzo")).toBe(false);
  });

  it("apre la schermata o la scheda scelta", () => {
    expect(qrDestination("casa-sol", null)).toBe("/p/casa-sol");
    expect(qrDestination("casa-sol", "t1")).toBe("/p/casa-sol/i/t1");
  });
});

describe("conteggio dei tocchi (R5)", () => {
  it("non conta robot e anteprime dei link", () => {
    expect(isBot(null)).toBe(true);
    expect(isBot("WhatsApp/2.23.20.0 A")).toBe(true);
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBot("facebookexternalhit/1.1")).toBe(true);
    expect(isBot("curl/8.5.0")).toBe(true);
    expect(isBot("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148")).toBe(false);
    expect(isBot("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36")).toBe(false);
  });

  it("riconosce solo i tipi ammessi", () => {
    expect(isEventKind("call")).toBe(true);
    expect(isEventKind("scan")).toBe(false); // la scansione la conta solo /q
    expect(isEventKind(3)).toBe(false);
  });

  it("dà il tipo giusto a ogni icona", () => {
    const tile = (t: Partial<PublicTile>) => ({ contactKind: null, ...t }) as PublicTile;
    expect(eventKindOf(tile({ action: { kind: "panel", body: "", buttons: [] } } as Partial<PublicTile>))).toBe("panel");
    expect(eventKindOf(tile({ action: { kind: "wifi" } } as unknown as Partial<PublicTile>))).toBe("panel");
    expect(eventKindOf(tile({ contactKind: "phone", action: { kind: "external", href: "tel:+34" } } as Partial<PublicTile>))).toBe("call");
    expect(eventKindOf(tile({ contactKind: "whatsapp", action: { kind: "external", href: "x" } } as Partial<PublicTile>))).toBe("whatsapp");
    expect(eventKindOf(tile({ contactKind: "map", action: { kind: "external", href: "x" } } as Partial<PublicTile>))).toBe("map");
    expect(eventKindOf(tile({ action: { kind: "external", href: "https://x" } } as Partial<PublicTile>))).toBe("link");
  });
});

describe("file da stampare (T3)", () => {
  const url = "https://donkeytap.com/q/ab3k9mzq";
  const text = { name: "Casa del Sol", cta: "Отсканируйте меня", address: "donkeytap.com/q/ab3k9mzq", proof: null };

  it("disegna il QR del codice giusto", () => {
    const matrix = qrMatrix(url);
    expect(matrix.length).toBeGreaterThanOrEqual(25);
    expect(matrix[0][0]).toBe(true); // angolo di posizionamento
    expect(qrSvg(url, null)).toContain("<path");
  });

  it("mette la scritta di prova solo se l'indirizzo non è definitivo", () => {
    expect(cardSvg("a6", url, text)).not.toContain("PROVA");
    const proof = cardSvg("a6", url, { ...text, proof: "PROVA – non stampare" });
    expect(proof).toContain("PROVA – non stampare");
    expect(qrSvg(url, "PROVA – non stampare")).toContain("PROVA – non stampare");
  });

  it("usa le misure di stampa e tiene il QR dentro il foglio", () => {
    const a6 = cardSvg("a6", url, text);
    expect(a6).toContain('width="105mm"');
    expect(a6).toContain('height="148mm"');
    expect(a6).toContain("Отсканируйте меня");
    for (const format of ["a6", "sticker"] as const) {
      const { qr } = cardLayout(format, text);
      const { w, h } = CARD_SIZE[format];
      expect(qr.x).toBeGreaterThan(0);
      expect(qr.x + qr.size).toBeLessThan(w);
      expect(qr.y + qr.size).toBeLessThan(h);
    }
  });

  it("protegge i caratteri speciali e accorcia i nomi lunghi", () => {
    expect(cardSvg("a6", url, { ...text, name: 'Bar <"Tom"> & Co' })).toContain("Bar &lt;&quot;Tom&quot;&gt; &amp; Co");
    const lines = wrap("Ristorante La Terrazza sul Mare di Los Cristianos Tenerife Sud", 22, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith("…")).toBe(true);
    for (const line of lines) expect(Array.from(line).length).toBeLessThanOrEqual(22);
  });
});
