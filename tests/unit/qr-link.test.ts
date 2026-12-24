import { describe, expect, it } from "vitest";

import { normalizeQrLink, qrFileName } from "@/lib/site/qr-link";

// Generatore di QR gratuito (fase 3 del sito): solo link web validi.
describe("normalizeQrLink", () => {
  it("accetta https e http, e aggiunge https:// se manca", () => {
    expect(normalizeQrLink("https://www.esempio.com/menu")).toBe("https://www.esempio.com/menu");
    expect(normalizeQrLink("http://esempio.com")).toBe("http://esempio.com");
    expect(normalizeQrLink("  www.esempio.com ")).toBe("https://www.esempio.com");
  });

  it("rifiuta testi, altri protocolli, credenziali e spazi", () => {
    for (const bad of ["", "ciao", "javascript:alert(1)", "mailto:a@b.com", "ftp://esempio.com", "https://u:p@esempio.com", "https://esem pio.com"]) {
      expect(normalizeQrLink(bad)).toBeNull();
    }
  });

  it("dà al file il nome del sito", () => {
    expect(qrFileName("https://www.esempio.com/a?b=1", "png")).toBe("qr-esempio-com.png");
    expect(qrFileName("https://bar.es", "svg")).toBe("qr-bar-es.svg");
  });
});
