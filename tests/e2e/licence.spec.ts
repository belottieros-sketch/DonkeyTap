import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { sitePath } from "../../src/lib/site/routes";
import { admin, noHorizontalScroll } from "./editor-helpers";

// Licenze gratuite (decisioni di Eros del 2026-12-24): finestra all'apertura
// una volta per visita, contatore vero, modulo di richiesta in 5 lingue.
test.describe("Licenze gratuite", () => {
  // Il limite è di 3 richieste al giorno per rete: i test partono da zero.
  test.beforeAll(async () => {
    await admin().from("license_attempts").delete().gte("created_at", "2000-01-01");
  });

  test.afterAll(async () => {
    await admin().from("license_requests").delete().like("company_name", "E2E Licenza%");
  });

  test("la finestra compare alla prima pagina, si chiude e non torna nella stessa visita", async ({ page }) => {
    await page.goto(sitePath("it", "home"));
    const popup = page.getByTestId("licence-popup");
    await expect(popup).toBeVisible();
    await expect(popup.getByTestId("licence-count")).toContainText(/Ne restano [\d.]+ su [\d.]+/);
    const results = await new AxeBuilder({ page }).include("[data-testid=licence-popup]").withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
    expect(results.violations).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(popup).toBeHidden();
    await page.goto(sitePath("it", "prices"));
    await expect(page.locator("#site-title")).toBeVisible();
    await expect(page.getByTestId("licence-popup")).toBeHidden();
  });

  test("dal pulsante della finestra al modulo; nel modulo la finestra non compare", async ({ page }) => {
    await page.goto(sitePath("en", "home"));
    await page.getByTestId("licence-popup-cta").click();
    await expect(page).toHaveURL(/\/free-licence$/);
    await expect(page.getByTestId("licence-form")).toBeVisible();
    await expect(page.getByTestId("licence-popup")).toBeHidden();
  });

  for (const lang of ["it", "ru"] as const) {
    test(`modulo a 360 px in ${lang}: errori accanto ai campi, poi richiesta inviata`, async ({ page }) => {
      await page.addInitScript(() => sessionStorage.setItem("dt_licence_seen", "1"));
      await page.goto(sitePath(lang, "licence"));
      await noHorizontalScroll(page);
      const form = page.getByTestId("licence-form");
      await page.getByTestId("licence-submit").click();
      await expect(page.getByTestId("licence-company-error")).toBeVisible();
      await expect(page.getByTestId("licence-privacy-error")).toBeVisible();

      await form.locator("input[name=company]").fill(`E2E Licenza ${lang}`);
      await form.locator("input[name=address]").fill("Calle Mayor 1, Adeje");
      await form.locator("input[name=vat]").fill("B12345678");
      await form.locator("input[name=pages]").fill("3");
      await form.locator("input[name=contact]").fill("Ana Prueba");
      await form.locator("input[name=email]").fill("ana@example.com");
      await page.getByTestId("licence-privacy").check();
      await expect(form.locator("input[name=turnstile]")).not.toHaveValue("", { timeout: 20_000 });
      await page.getByTestId("licence-submit").click();
      await expect(page.getByTestId("licence-done")).toBeVisible();
      await noHorizontalScroll(page);

      const { data } = await admin().from("license_requests").select("pages, language, status").eq("company_name", `E2E Licenza ${lang}`).single();
      expect(data).toEqual({ pages: 3, language: lang, status: "new" });
    });
  }
});
