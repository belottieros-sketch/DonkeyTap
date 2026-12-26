import { randomUUID } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { SITE_PAGES, sitePath } from "../../src/lib/site/routes";

import { login, newInviteCode, noHorizontalScroll } from "./editor-helpers";

import { skipLicencePopup } from "./site-helpers";

test.beforeEach(async ({ page }) => skipLicencePopup(page));

// Editor largo e schermata da PC (docs/PIANO-WEB.md), su uno schermo da 1280 px.

test.describe("editor largo: anteprima dal vivo", () => {
  test.skip(!!process.env.E2E_BASE_URL, "Solo con il Supabase locale");

  test("il telefono a destra cambia mentre si scrive, prima di salvare", async ({ page }) => {
    test.setTimeout(120_000);
    const run = randomUUID().slice(0, 8);
    await page.context().addCookies([
      { name: "dt_lang", value: "it", url: "http://localhost" },
      { name: "dt_ui", value: "it", url: "http://localhost" },
    ]);
    await login(page, `pc-${run}@test.donkeytap.local`, await newInviteCode());
    await expect(page).toHaveURL(/\/app\/benvenuto/);
    await page.getByTestId("welcome-name").fill(`Comune ${run}`);
    await page.getByTestId("welcome-contract").check();
    await page.getByTestId("welcome-form").locator("button[type=submit]").click();
    await expect(page).toHaveURL(/\/app\/nuova/);
    await page.getByTestId("template-restaurant").check();
    await page.getByTestId("page-name").fill(`Trattoria ${run}`);
    await page.getByTestId("page-slug").fill(`pc-${run}`);
    await page.getByTestId("new-page-form").locator("button[type=submit]").click();
    await expect(page).toHaveURL(/\/app\/p\/[0-9a-f-]{36}$/);
    const profileUrl = new URL(page.url()).pathname;

    const phone = page.getByTestId("live-phone");
    await expect(phone).toBeVisible();
    await expect(phone.getByTestId("profile-name")).toHaveText(`Trattoria ${run}`);
    await noHorizontalScroll(page);

    // Dati: il nome cambia nel telefono a ogni lettera, senza salvare.
    await page.goto(`${profileUrl}/dati`);
    await page.getByTestId("details-name").fill(`Osteria ${run}`);
    await expect(phone.getByTestId("profile-name")).toHaveText(`Osteria ${run}`);

    // Aspetto: lo sfondo scelto appare subito.
    await page.goto(`${profileUrl}/aspetto`);
    const choice = page.locator("[data-testid^=bg-]:not(:checked)").first();
    const key = (await choice.getAttribute("data-testid"))!.slice(3);
    await choice.locator("..").click();
    await expect(phone.getByTestId("wall").locator("img")).toHaveAttribute("src", new RegExp(`/sfondi/${key}\\.`));

    // Icona nuova: compare nel telefono mentre si scrive il nome.
    await page.goto(`${profileUrl}/icone/nuova/phone`);
    await page.getByTestId("tile-label").fill("Centralino");
    await page.getByTestId("tile-value").fill("+39 030 123 4567");
    await expect(phone.getByRole("link", { name: "Centralino" })).toBeVisible();

    // Scheda: il telefono la mostra aperta, con i pulsanti.
    await page.goto(`${profileUrl}/icone/nuova/panel`);
    await page.getByTestId("tile-label").fill("Numeri utili");
    await page.getByTestId("tile-body").fill("Uffici del Comune");
    await page.locator("input[name=button_label_1]").fill("Emergenze");
    await page.locator("input[name=button_href_1]").fill("tel:112");
    await expect(phone.getByTestId("panel-buttons").getByRole("link", { name: "Emergenze" })).toHaveAttribute("href", "tel:112");
    await noHorizontalScroll(page);

    // Nell'anteprima a tutta pagina il telefono laterale non c'è.
    await page.goto(`${profileUrl}/anteprima`);
    await expect(page.getByTestId("preview-banner")).toBeVisible();
    await expect(page.getByTestId("live-phone")).toHaveCount(0);
  });
});

test.describe("schermata pubblica da PC (versione A)", () => {
  test("sfondo sfocato, telefono al centro e QR per aprirla sul telefono", async ({ page }) => {
    await page.goto("/trattoria-del-molo?lang=it");
    await expect(page.getByTestId("profile-name")).toBeVisible();
    await expect(page.getByTestId("desktop-backdrop")).toBeVisible();
    const card = page.getByTestId("desktop-qr");
    await expect(card).toBeVisible();
    await expect(card).toContainText("Aprila sul telefono");
    await expect(card.locator("svg")).toBeVisible();
    await expect(card).toContainText("/trattoria-del-molo");
    await noHorizontalScroll(page);

    // Il riquadro sta accanto al telefono, senza coprirlo.
    const phone = await page.locator(".dt-phone").boundingBox();
    const qr = await card.boundingBox();
    expect(qr!.x).toBeGreaterThan(phone!.x + phone!.width);

    // Su un telefono il riquadro non c'è.
    await page.setViewportSize({ width: 360, height: 740 });
    await expect(card).toBeHidden();
    await expect(page.getByTestId("desktop-backdrop")).toBeHidden();
  });
});

// Sito da PC (decisioni di Eros del 2026-12-24): menu a tendine e telefono
// d'esempio che si sfoglia trascinando col mouse.
test.describe("sito da PC", () => {
  test("menu a tendine: si apre col mouse e porta alla pagina", async ({ page }) => {
    await page.goto("/it");
    const toggle = page.getByTestId("site-mega-for");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await page.locator("#site-mega-for").getByRole("link").filter({ hasText: "Ristoranti" }).click();
    await expect(page).toHaveURL(/\/it\/ristoranti$/);
  });

  // Donkey Lab nel menu principale, fuori dalle tendine (Eros, 2026-12-26).
  test("menu principale: Donkey Lab porta a donkeylab.es in una scheda nuova", async ({ page }) => {
    await page.goto("/it");
    await expect(page.locator("#site-mega-resources").getByTestId("site-nav-donkeylab")).toHaveCount(0);
    const link = page.locator(".site-nav").getByTestId("site-nav-donkeylab");
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "https://www.donkeylab.es");
    await expect(link).toHaveAttribute("target", "_blank");
  });

  test("telefono d'esempio: si sfoglia trascinando col mouse, il clic dopo il trascinamento non apre l'icona", async ({ page }) => {
    await page.goto("/it");
    const phone = page.getByTestId("demo-phone").first();
    const grid = phone.getByTestId("tile-grid");
    await expect(phone.getByTestId("page-dots")).toBeVisible();
    const box = await grid.boundingBox();
    if (!box) throw new Error("griglia non visibile");
    // A metà della griglia: in basso può esserci la striscia della lingua
    // suggerita (il browser dei test è in inglese), che col sito all'85% copre
    // la parte bassa del telefono.
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width - 30, y);
    await page.mouse.down();
    await page.mouse.move(box.x + 30, y, { steps: 6 });
    await page.mouse.up();
    await expect(grid).toHaveAttribute("data-page", "1");
    await expect(phone.getByTestId("demo-notice")).toHaveCount(0);
  });
});

// Fase 6 (accessibilità): le pagine del sito anche a 1280 px, con la tendina
// del menu aperta sulla home (in inglese e in russo, il testo più lungo).
test.describe("sito da PC: accessibilità", () => {
  for (const lang of ["en", "ru"] as const) {
    test(`${lang}: nessun errore WCAG 2.2 AA a 1280 px`, async ({ page }) => {
      test.setTimeout(120_000);
      for (const name of SITE_PAGES) {
        const path = sitePath(lang, name);
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 }), path).toHaveCount(1);
        if (name === "home") {
          await page.getByTestId("site-mega-for").click();
          await expect(page.getByTestId("site-mega-for")).toHaveAttribute("aria-expanded", "true");
        }
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .exclude("[data-testid=demo-phone] .dt-screen")
          .exclude(".site-marquee")
          .analyze();
        expect(results.violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      }
    });
  }
});
