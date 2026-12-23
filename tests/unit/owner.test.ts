import { describe, expect, it } from "vitest";

import { checkHref, initials } from "@/lib/owner";

// T6.1: ogni voce di «Per iniziare» porta al punto giusto dell'editor.
describe("Modalità titolare (T6.1)", () => {
  it("le voci portano all'editor della pagina", () => {
    expect(checkHref("abc", "logo")).toBe("/app/p/abc/dati");
    expect(checkHref("abc", "wifi")).toBe("/app/p/abc/icone/nuova/wifi");
    expect(checkHref("abc", "qr")).toBe("/app/p/abc/qr");
    expect(checkHref("abc", "published")).toBe("/app/p/abc");
    expect(checkHref("abc", "bar")).toBe("/app/p/abc/icone");
  });

  it("iniziali del tasto senza logo, anche in cirillico", () => {
    expect(initials("Casa Pinco")).toBe("CP");
    expect(initials("Бар")).toBe("Б");
    expect(initials("  ")).toBe("·");
  });
});
