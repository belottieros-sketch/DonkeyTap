import { describe, expect, it } from "vitest";

import { readPendingSignup, slugVariant, writePendingSignup } from "@/lib/signup";

// Registrazione libera (docs/PIANO-REGISTRAZIONE.md): il cookie del primo
// passo e le varianti dell'indirizzo.
describe("registrazione libera", () => {
  it("rilegge solo un cookie valido", () => {
    const value = { template: "person", name: "Bar Sole", slug: "bar-sole", lang: "it" } as const;
    expect(readPendingSignup(writePendingSignup(value))).toEqual(value);
    expect(readPendingSignup(undefined)).toBeNull();
    expect(readPendingSignup("non json")).toBeNull();
    expect(readPendingSignup(JSON.stringify({ ...value, template: "casino" }))).toBeNull();
    expect(readPendingSignup(JSON.stringify({ ...value, slug: "Bar Sole" }))).toBeNull();
    expect(readPendingSignup(JSON.stringify({ ...value, lang: "fr" }))).toBeNull();
    // T7 (L12): la pagina Linktree da importare, solo come indirizzo linktr.ee pulito.
    const withLinktree = { ...value, linktree: "https://linktr.ee/bar_sole" };
    expect(readPendingSignup(writePendingSignup(withLinktree))).toEqual(withLinktree);
    expect(readPendingSignup(JSON.stringify({ ...value, linktree: "https://example.com/x" }))).toBeNull();
  });

  it("propone nome-2, nome-3… senza superare 40 caratteri", () => {
    expect(slugVariant("bar-sole", 2)).toBe("bar-sole-2");
    const long = "a".repeat(39) + "b";
    expect(slugVariant(long, 2)).toHaveLength(40);
    expect(slugVariant("abc-defghijklmnopqrstuvwxyz-0123456789-", 3).endsWith("-3")).toBe(true);
  });
});
