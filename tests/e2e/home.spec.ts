import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { skipLicencePopup } from "./site-helpers";

test.beforeEach(async ({ page }) => skipLicencePopup(page));

// Home del sito (fase 2, docs/PIANO-SITO.md): promessa, campo del nome con la
// disponibilità, telefono interattivo con esempi inventati, 4 piani con i prezzi
// della tabella plans (decisione di Eros del 2026-12-24).
test.describe("Home", () => {
  test("promessa, un solo titolo principale, 4 piani con i prezzi e piè di pagina Donkey Lab", async ({ page }) => {
    await page.goto("/it");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByTestId("page-title")).toContainText("Niente più carte NFC");
    for (const plan of ["free", "pro", "business", "enterprise"]) await expect(page.getByTestId(`plan-${plan}`)).toBeVisible();
    // Annuale di partenza: 10 € al mese; mensile: 12 €. IVA esclusa.
    await expect(page.getByTestId("plan-pro-price")).toContainText("10");
    await expect(page.getByTestId("plan-pro-price")).toContainText("€");
    await page.getByTestId("billing-monthly").click();
    await expect(page.getByTestId("plan-pro-price")).toContainText("12");
    await expect(page.getByTestId("plan-business-price")).toContainText("15");
    await expect(page.getByTestId("plan-enterprise-price")).not.toContainText("€");
    await expect(page.getByTestId("plan-vat")).toBeVisible();
    await expect(page.getByTestId("site-donkeylab")).toHaveAttribute("href", "https://www.donkeylab.es");
    await expect(page.getByTestId("make-video")).toBeVisible();
  });

  test("telefono d'esempio: si sfoglia, marchio e tasto del titolare in vista", async ({ page }) => {
    await page.goto("/it");
    const phone = page.getByTestId("demo-phone").first();
    const grid = phone.getByTestId("tile-grid");
    await expect(phone.getByTestId("page-dots")).toBeVisible();
    await expect(phone.getByTestId("brand-strip")).toBeVisible();
    // Le pagine si sfogliano coi puntini (anche col dito; col mouse in desktop.spec.ts).
    await phone.getByTestId("page-dots").locator("button").nth(1).click();
    await expect(grid).toHaveAttribute("data-page", "1");
    // Il tasto del titolare sta al centro della barra (anche con 3 azioni) e
    // mostra le iniziali dell'esempio scelto.
    await phone.getByRole("tab").nth(2).click();
    const bar = await phone.locator(".dt-dock").boundingBox();
    const owner = await phone.getByTestId("owner-button").boundingBox();
    if (bar && owner) expect(Math.abs(owner.x + owner.width / 2 - (bar.x + bar.width / 2))).toBeLessThan(8);
    const initials = (await phone.getByTestId("profile-name").innerText()).split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
    await expect(phone.getByTestId("owner-button")).toHaveText(initials);
    // Il tasto centrale apre il pannello d'esempio del titolare.
    await phone.getByTestId("owner-button").click();
    await expect(phone.getByTestId("owner-sheet")).toBeVisible();
  });

  test("le sfumature del sito non coprono la foto di sfondo del telefono d'esempio", async ({ page }) => {
    await page.goto("/it");
    const phone = page.getByTestId("demo-phone").first();
    await expect(phone.getByTestId("profile-name")).toBeVisible();
    const backgrounds = await phone.locator("main > *").evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundImage));
    expect(backgrounds.length).toBeGreaterThan(0);
    for (const bg of backgrounds) expect(bg).not.toContain("radial-gradient");
  });

  test("il campo del nome dice se è libero e porta a Crea con il nome già scritto", async ({ page }) => {
    await page.goto("/it");
    const input = page.getByTestId("hero-name-input");
    await input.fill("trattoria-del-molo");
    await expect(page.getByTestId("hero-name-status")).toHaveAttribute("data-status", "taken");
    const free = `prova-${Date.now().toString(36)}`;
    await input.fill(`Prova ${free.slice(6)}`);
    await expect(page.getByTestId("hero-name-status")).toHaveAttribute("data-status", "ok");
    await page.getByTestId("hero-name-submit").click();
    await expect(page).toHaveURL(new RegExp(`/crea\\?nome=prova-${free.slice(6)}$`));
    await expect(page.getByTestId("open-slug")).toHaveValue(`prova-${free.slice(6)}`);
  });

  test("telefono interattivo: esempi per tipo, le schede si aprono dentro la home", async ({ page }) => {
    await page.goto("/it");
    const phone = page.getByTestId("demo-phone");
    await expect(phone.getByTestId("profile-name")).toHaveText("Trattoria Esempio");
    await phone.getByRole("link", { name: "Menù" }).click();
    await expect(page).toHaveURL(/\/it$/);
    await expect(phone.getByRole("heading", { level: 2, name: "Menù" })).toBeVisible();
    await phone.getByTestId("panel-back").click();
    await expect(phone.getByTestId("profile-name")).toBeVisible();

    // Un collegamento esterno finto non porta fuori dalla home.
    await phone.getByRole("link", { name: "Instagram" }).click();
    await expect(page).toHaveURL(/\/it$/);
    await expect(phone.getByTestId("demo-notice")).toBeVisible();

    // Frecce della tastiera tra gli esempi.
    await page.getByTestId("demo-tab-restaurant").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("demo-tab-rental")).toHaveAttribute("aria-selected", "true");
    await expect(phone.getByTestId("profile-name")).toHaveText("Casa Esempio");
    await expect(page.getByTestId("demo-video-rental")).toBeVisible();
    for (const key of ["town", "person", "business"]) {
      await page.getByTestId(`demo-tab-${key}`).click();
      await expect(phone.getByTestId("tile-grid")).toBeVisible();
    }
  });

  test("a 360 px non scorre in orizzontale e non ha errori di accessibilità", async ({ page }) => {
    await page.goto("/it");
    await expect(page.getByTestId("demo-phone").getByTestId("profile-name")).toBeVisible();
    await page.waitForTimeout(400);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .exclude("[data-testid=demo-phone] .dt-screen")
      .analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });

  test("il controllo di salute risponde in JSON", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ status: "ok", database: "ok" });
  });
});

// Fase Estetica: interruttore dei piani con il telefono disegnato.
test("prezzi in home: l'interruttore mostra le funzioni del piano scelto", async ({ page }) => {
  await page.goto("/it");
  const sw = page.getByTestId("plan-switch");
  await expect(sw).toHaveAttribute("data-plan", "free");
  await page.getByTestId("plan-switch-business").click();
  await expect(sw).toHaveAttribute("data-plan", "business");
  await expect(page.getByTestId("plan-switch-business")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("plan-switch-items")).toContainText("Fino a 3 pagine");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("per chi è: 4 righe sfalsate col telefono che gira e i link alle pagine", async ({ page }) => {
  await page.goto("/it");
  const spin = page.getByTestId("site-spin");
  await expect(spin.locator("article")).toHaveCount(4);
  await expect(spin.getByRole("heading", { name: "Il menù nella lingua di chi lo legge." })).toBeVisible();
  await expect(spin.getByRole("link", { name: /Per ristoranti e bar/ })).toHaveAttribute("href", "/it/ristoranti");
  await expect(spin.getByRole("navigation").getByRole("link")).toHaveCount(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
