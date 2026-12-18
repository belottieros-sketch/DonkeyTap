import { expect, test } from "@playwright/test";

test.describe("T0: pagina di prova", () => {
  test("si apre, raggiunge il database e mostra la versione", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "DonkeyTap" })).toBeVisible();
    await expect(page.getByTestId("db-status")).toHaveAttribute("data-ok", "true");
    await expect(page.getByTestId("app-version")).toHaveText(/^\d+\.\d+\.\d+/);
  });

  test("a 360 px la pagina non scorre in orizzontale", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("db-status")).toHaveAttribute("data-ok", /true|false/);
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
