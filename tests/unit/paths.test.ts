import { describe, expect, it } from "vitest";

import { isPublicScreenBase, isScreenHref, screenPath, shortPath } from "@/lib/paths";
import { qrDestination } from "@/lib/qr";

// Indirizzi corti (fase A, docs/PIANO-SITO.md).
describe("indirizzi delle schermate", () => {
  it("la schermata e le schede stanno su /{nome}", () => {
    expect(screenPath("casa-del-sol")).toBe("/casa-del-sol");
    expect(screenPath("casa-del-sol", "abc")).toBe("/casa-del-sol/i/abc");
    expect(qrDestination("casa-del-sol", null)).toBe("/casa-del-sol");
  });

  it("i link salvati con /p/ diventano corti", () => {
    expect(shortPath("/p/borza-holidays")).toBe("/borza-holidays");
    expect(shortPath("https://esempio.com/p/x")).toBe("https://esempio.com/p/x");
  });

  it("riconosce le schermate e lascia fuori le pagine del sito", () => {
    expect(isScreenHref("/p/borza-holidays")).toBe(true);
    expect(isScreenHref("/borza-holidays")).toBe(true);
    expect(isScreenHref("/rubrica")).toBe(false);
    expect(isScreenHref("/app/p/1")).toBe(false);
    expect(isScreenHref("https://esempio.com")).toBe(false);
    expect(isPublicScreenBase("/casa")).toBe(true);
    expect(isPublicScreenBase("/app/p/1/anteprima")).toBe(false);
    expect(isPublicScreenBase("")).toBe(false);
    expect(isPublicScreenBase("#esempio-restaurant")).toBe(false);
  });
});
