import { describe, expect, it } from "vitest";

import { openingState, type OpeningHours } from "@/lib/hours";

// Aperto/chiuso calcolato nel fuso dell'organizzazione (CLAUDE.md: niente
// valori legati a Tenerife nel codice; fuso per organizzazione).
const restaurant: OpeningHours = {
  tue: [["12:30", "16:00"], ["19:00", "23:30"]],
  fri: [["19:00", "01:00"]],
  sat: [["12:30", "00:30"]],
};

// 2026-12-15 è un martedì. Le Canarie in inverno sono a UTC+0.
const at = (iso: string) => new Date(iso);

describe("orari di apertura", () => {
  it("senza orari non mostra nulla", () => {
    expect(openingState(null, "Atlantic/Canary")).toBeNull();
    expect(openingState({}, "Atlantic/Canary")).toBeNull();
  });

  it("aperto a pranzo, con l'ora di chiusura", () => {
    expect(openingState(restaurant, "Atlantic/Canary", at("2026-12-15T13:00:00Z"))).toEqual({
      open: true,
      closesAt: "16:00",
    });
  });

  it("chiuso tra pranzo e cena: riapre oggi", () => {
    expect(openingState(restaurant, "Atlantic/Canary", at("2026-12-15T17:00:00Z"))).toEqual({
      open: false,
      opensAt: { time: "19:00", dayOffset: 0, weekday: "tue" },
    });
  });

  it("chiuso il martedì sera: riapre venerdì (fra tre giorni)", () => {
    expect(openingState(restaurant, "Atlantic/Canary", at("2026-12-15T23:45:00Z"))).toEqual({
      open: false,
      opensAt: { time: "19:00", dayOffset: 3, weekday: "fri" },
    });
  });

  it("dopo mezzanotte resta aperto se l'orario del giorno prima prosegue", () => {
    // Sabato 00:15: è ancora il turno del venerdì (19:00–01:00).
    expect(openingState(restaurant, "Atlantic/Canary", at("2026-12-19T00:15:00Z"))).toEqual({
      open: true,
      closesAt: "01:00",
    });
  });

  it("domenica notte che prosegue nel lunedì successivo", () => {
    const hours: OpeningHours = { sun: [["20:00", "02:00"]] };
    // Lunedì 2026-12-21 01:00 alle Canarie.
    expect(openingState(hours, "Atlantic/Canary", at("2026-12-21T01:00:00Z"))).toEqual({
      open: true,
      closesAt: "02:00",
    });
  });

  it("usa il fuso dell'organizzazione, non quello del server", () => {
    // 11:45 UTC = 12:45 a Zurigo (aperto) e 11:45 alle Canarie (chiuso).
    const instant = at("2026-12-15T11:45:00Z");
    expect(openingState(restaurant, "Europe/Zurich", instant)?.open).toBe(true);
    expect(openingState(restaurant, "Atlantic/Canary", instant)?.open).toBe(false);
  });

  it("riconosce l'ora legale estiva", () => {
    // Luglio: Canarie a UTC+1. 11:45 UTC = 12:45 locali → aperto (martedì 2027-07-13).
    expect(openingState(restaurant, "Atlantic/Canary", at("2027-07-13T11:45:00Z"))?.open).toBe(true);
  });
});
