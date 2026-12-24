import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Fase 3 del sito (docs/PIANO-SITO.md): pagine del lancio, menu, generatore di QR.
const PAGES = [
  ["/prezzi", "Prezzi semplici"],
  ["/ristoranti", "Il tuo ristorante"],
  ["/case-vacanza", "La tua casa vacanza"],
  ["/generatore-qr", "Generatore di QR"],
  ["/domande", "Domande frequenti"],
  ["/contatti", "Contatti"],
] as const;

test.describe("Pagine del sito", () => {
  for (const [path, title] of PAGES) {
    test(`${path}: titolo, nessuno scorrimento orizzontale a 360 px, accessibilità`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.getByTestId("page-title")).toContainText(title);
      await expect(page.getByTestId("site-company")).toBeVisible();
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .exclude("[data-testid=demo-phone] .dt-screen")
        .exclude(".site-marquee")
        .analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }

  test("menu del telefono: porta alle pagine", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("site-menu").click();
    await page.getByRole("link", { name: "Case vacanza" }).first().click();
    await expect(page).toHaveURL(/\/case-vacanza$/);
    // Next tiene la pagina precedente nascosta (Activity): contano solo quelle visibili.
    await expect(page.locator("[data-testid=page-title]:visible")).toContainText("La tua casa vacanza");
    await expect(page.locator("[data-testid=demo-phone]:visible").getByTestId("profile-name")).toHaveText("Casa Esempio");
  });

  test("prezzi senza cifre", async ({ page }) => {
    await page.goto("/prezzi");
    await expect(page.getByTestId("price-table")).toBeVisible();
    await expect(page.locator("main")).not.toContainText("€");
  });

  test("generatore di QR: link sbagliato, poi QR e download PNG e SVG", async ({ page }) => {
    await page.goto("/generatore-qr");
    await page.getByTestId("qr-input").fill("ciao");
    await expect(page.getByTestId("qr-png")).toHaveCount(0);
    await page.getByTestId("qr-input").fill("www.esempio.com");
    await expect(page.getByTestId("qr-preview").locator("img")).toHaveAttribute("src", /^data:image\/png/);
    await expect(page.getByTestId("qr-png")).toHaveAttribute("download", "qr-esempio-com.png");
    await expect(page.getByTestId("qr-svg")).toHaveAttribute("href", /^data:image\/svg\+xml/);
    const download = page.waitForEvent("download");
    await page.getByTestId("qr-svg").click();
    expect((await download).suggestedFilename()).toBe("qr-esempio-com.svg");
  });

  test("aviso legal con il segnaposto, e l'indirizzo non è una pagina cliente", async ({ page }) => {
    await page.goto("/aviso-legal?lang=es");
    await expect(page.getByTestId("legal-body")).toContainText("TEXTO PROVISIONAL");
    await page.goto("/");
    await page.getByTestId("hero-name-input").fill("aviso-legal");
    await expect(page.getByTestId("hero-name-status")).toHaveAttribute("data-status", "taken");
  });
});
