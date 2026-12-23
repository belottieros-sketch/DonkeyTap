import { expect, test } from "@playwright/test";

// Home di donkeytap.com (piano dominio): presentazione e «Crea la tua pagina».
test.describe("Home", () => {
  test("presenta DonkeyTap e porta a Crea la tua pagina", async ({ page }) => {
    await page.goto("/?lang=it");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Il telefono del tuo locale, in un QR");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await page.getByTestId("home-start").click();
    await expect(page).toHaveURL(/\/crea$/);
  });

  test("a 360 px non scorre in orizzontale, anche in russo", async ({ page }) => {
    await page.goto("/?lang=ru");
    await expect(page.getByTestId("home-title")).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("il controllo di salute risponde in JSON", async ({ request }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ status: "ok", database: "ok" });
  });
});
