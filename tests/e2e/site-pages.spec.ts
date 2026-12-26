import { readFileSync } from "node:fs";

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { pageText } from "../../src/lib/site/page-text";
import { BASE_LANG, SITE_LANGS, SITE_PAGES, sitePath } from "../../src/lib/site/routes";
import type { Messages } from "../../src/lib/i18n/translator";

import { skipLicencePopup } from "./site-helpers";

test.beforeEach(async ({ page }) => skipLicencePopup(page));

// Sito pubblico (fasi 3–4, docs/PIANO-SITO.md): 8 pagine in 5 lingue, menu,
// lingua suggerita (mai forzata), hreflang, sitemap, generatore di QR.
const messages = Object.fromEntries(
  SITE_LANGS.map((lang) => [lang, JSON.parse(readFileSync(`messages/${lang}.json`, "utf8")) as Messages]),
);

test.describe("Pagine del sito in 5 lingue", () => {
  for (const lang of SITE_LANGS) {
    test(`${lang}: ogni pagina ha un titolo, la sua lingua, niente scorrimento orizzontale a 360 px e nessun errore di accessibilità`, async ({ page }) => {
      test.setTimeout(120_000);
      for (const name of SITE_PAGES) {
        const path = sitePath(lang, name);
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 }), path).toHaveCount(1);
        const text = pageText(messages[lang]!, name);
        if (name === "legal") await expect(page.getByTestId("legal-body"), path).toBeVisible();
        else await expect(page.getByTestId("page-title"), path).toContainText(text.title);
        await expect(page).toHaveTitle(text.metaTitle);
        await expect(page.locator(".site").first()).toHaveAttribute("lang", lang);
        await expect(page.getByTestId("site-company")).toBeVisible();
        await page.waitForTimeout(200);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, path).toBeLessThanOrEqual(0);
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .exclude("[data-testid=demo-phone] .dt-screen")
          .exclude(".site-marquee")
          .analyze();
        expect(results.violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      }
    });
  }

  test("hreflang con x-default, indirizzo canonico e immagine per i link condivisi", async ({ page, request }) => {
    await page.goto("/es/precios");
    const alternates = page.locator('link[rel="alternate"][hreflang]');
    await expect(alternates).toHaveCount(6);
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute("href", /\/prices$/);
    await expect(page.locator('link[rel="alternate"][hreflang="ru"]')).toHaveAttribute("href", /\/ru\/ceny$/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/es\/precios$/);
    const image = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(image).toMatch(/\/api\/og\/es\/prices$/);
    const png = await request.get(new URL(image!).pathname);
    expect(png.status()).toBe(200);
    expect(png.headers()["content-type"]).toBe("image/png");
  });

  test("sitemap con le 5 lingue e robots", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/es/precios</loc>");
    expect(sitemap).toContain('hreflang="x-default"');
    expect(sitemap).not.toContain("aviso-legal");
    // In locale e sul sito di prova nessuna indicizzazione.
    expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  });

  test("i vecchi indirizzi italiani portano alle pagine italiane nuove", async ({ page }) => {
    await page.goto("/prezzi");
    await expect(page).toHaveURL(/\/it\/prezzi$/);
    await expect(page.getByTestId("page-title")).toContainText("Prezzi semplici");
    await page.goto("/case-vacanza");
    await expect(page).toHaveURL(/\/it\/case-vacanza$/);
    // L'inglese sta alla radice: /en e /en/… portano lì (fase 6).
    await page.goto("/en/prices");
    await expect(page).toHaveURL(/\/prices$/);
  });

  // Fase 6: ogni indirizzo della sitemap risponde 200 e ogni link interno delle
  // sue pagine porta a una pagina che esiste (200 o reindirizzamento).
  test("nessun link interno rotto nelle pagine della sitemap", async ({ request }) => {
    test.setTimeout(180_000);
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
    expect(pages.length).toBeGreaterThan(50);
    const status = new Map<string, number>();
    const broken: string[] = [];
    const visit = async (path: string) => {
      if (!status.has(path)) status.set(path, (await request.get(path, { maxRedirects: 0 })).status());
      return status.get(path)!;
    };
    for (const page of pages) {
      const response = await request.get(page);
      if (response.status() !== 200) broken.push(`${page}: ${response.status()}`);
      const html = await response.text();
      for (const [, href] of html.matchAll(/<a [^>]*href="(\/[^"#?]*)/g)) {
        const code = await visit(href!);
        if (![200, 307, 308].includes(code)) broken.push(`${page} → ${href}: ${code}`);
      }
    }
    expect(broken).toEqual([]);
  });

  test("selettore della lingua: stessa pagina in un'altra lingua, anche gli esempi del telefono", async ({ page }) => {
    await page.goto("/restaurants");
    await page.locator("footer").getByTestId("site-lang-de").click();
    await expect(page).toHaveURL(/\/de\/restaurants$/);
    await expect(page.locator("[data-testid=page-title]:visible")).toContainText("Ihr Restaurant");
    await expect(page.locator("[data-testid=demo-phone]:visible").getByTestId("profile-name")).toHaveText("Trattoria Beispiel");
  });

  test("menu del telefono: porta alle pagine", async ({ page }) => {
    await page.goto("/it");
    await page.getByTestId("site-menu").click();
    // La voce sta nel gruppo «Per chi è» del menu (non quella del piè di pagina).
    await page.getByTestId("site-drawer-for").click();
    await page.getByTestId("site-drawer-for").locator("..").getByRole("link", { name: "Case vacanza" }).click();
    await expect(page).toHaveURL(/\/it\/case-vacanza$/);
    // Next tiene la pagina precedente nascosta (Activity): contano solo quelle visibili.
    await expect(page.locator("[data-testid=page-title]:visible")).toContainText("La tua casa vacanza");
    await expect(page.locator("[data-testid=demo-phone]:visible").getByTestId("profile-name")).toHaveText("Casa Esempio");
  });

  // Menu in alto più completo (decisione di Eros del 2026-12-24): tendine sul PC,
  // gruppi a fisarmonica nel menu del telefono.
  test("menu in alto: gruppi con le voci, sul PC e sul telefono", async ({ page }) => {
    await page.goto("/it");
    const desktop = page.getByTestId("site-mega-for");
    if (await desktop.isVisible()) {
      await desktop.click();
      await expect(desktop).toHaveAttribute("aria-expanded", "true");
      await page.locator(".site-mega:visible").getByRole("link").filter({ hasText: "Ristoranti" }).click();
    } else {
      await page.getByTestId("site-menu").click();
      await page.getByTestId("site-drawer-for").click();
      await page.getByTestId("site-drawer-for").locator("..").getByRole("link").filter({ hasText: "Ristoranti" }).click();
    }
    await expect(page).toHaveURL(/\/it\/ristoranti$/);
  });

  test("prezzi: 4 piani con le cifre in euro in ogni lingua", async ({ page }) => {
    for (const lang of SITE_LANGS) {
      await page.goto(sitePath(lang, "prices"));
      await expect(page.getByTestId("price-table")).toBeVisible();
      await expect(page.locator("[data-plan]")).toHaveCount(4);
      await expect(page.getByTestId("plan-pro-price")).toContainText("€");
    }
  });

  test("generatore di QR: link sbagliato, poi QR e download PNG e SVG", async ({ page }) => {
    await page.goto(sitePath("it", "qr"));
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

  test("note legali con il segnaposto; gli indirizzi del sito non sono pagine dei clienti", async ({ page }) => {
    await page.goto("/aviso-legal");
    await expect(page).toHaveURL(/\/es\/aviso-legal$/);
    await expect(page.getByTestId("legal-body")).toContainText("TEXTO PROVISIONAL");
    await page.goto(sitePath(BASE_LANG, "home"));
    for (const slug of ["aviso-legal", "faq", "holiday-rentals"]) {
      await page.getByTestId("hero-name-input").fill(slug);
      await expect(page.getByTestId("hero-name-status")).toHaveAttribute("data-status", "taken");
    }
  });
});

test.describe("Lingua suggerita", () => {
  test.use({ locale: "de-DE" });

  test("propone la lingua del browser senza spostare, e chi chiude non la rivede", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
    const hint = page.getByTestId("site-lang-hint");
    await expect(hint).toContainText("Diese Seite gibt es auch auf Deutsch.");
    await expect(hint.getByRole("link")).toHaveAttribute("href", "/de");
    await hint.getByRole("button", { name: "Schließen" }).click();
    await expect(hint).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId("page-title")).toBeVisible();
    await expect(page.getByTestId("site-lang-hint")).toHaveCount(0);
    await page.goto("/de");
    await expect(page.getByTestId("site-lang-hint")).toHaveCount(0);
  });
});

// Menu «Per chi è» completo e Soluzioni su misura (decisioni di Eros del 2026-12-25).
test.describe("Per chi è e Soluzioni su misura", () => {
  test("il menu porta alle 6 pagine per tipo e a Soluzioni su misura", async ({ page }) => {
    await page.goto("/it");
    for (const [key, path] of [
      ["restaurants", "/it/ristoranti"],
      ["rentals", "/it/case-vacanza"],
      ["hotels", "/it/hotel"],
      ["towns", "/it/comuni"],
      ["businesses", "/it/aziende"],
      ["people", "/it/professionisti"],
      ["custom", "/it/software-su-misura"],
    ] as const) {
      await expect(page.getByTestId(`site-nav-${key}`).first()).toHaveAttribute("href", path);
    }
  });

  // Richiesta di Eros del 2026-12-26: immagini e animazioni su tutte le pagine.
  for (const path of ["/it/ristoranti", "/it/case-vacanza", "/it/hotel", "/it/comuni", "/it/aziende", "/ru/spetsialisty"]) {
    test(`${path}: 3 righe col telefono che gira e le altre funzioni in fila`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByTestId("sector-spin").locator("article")).toHaveCount(3);
      await expect(page.getByTestId("sector-more").locator("li")).toHaveCount(3);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test("la pagina Hotel mostra l'esempio dell'hotel", async ({ page }) => {
    await page.goto("/it/hotel");
    await expect(page.getByTestId("demo-phone")).toContainText("Hotel Esempio");
  });

  test("Soluzioni su misura: Donkey Lab in una scheda nuova e Scrivici verso Contatti", async ({ page }) => {
    await page.goto("/de/individuelle-software");
    const lab = page.getByTestId("custom-lab").first();
    await expect(lab).toHaveAttribute("href", "https://www.donkeylab.es");
    await expect(lab).toHaveAttribute("target", "_blank");
    await page.getByTestId("custom-write").first().click();
    await expect(page).toHaveURL(/\/de\/kontakt$/);
  });
});

// Fase 6 (accessibilità, WCAG 2.2 AA): oltre alle pagine ferme, anche i menu
// aperti, il modulo Contatti con gli errori e l'inizio della registrazione.
test.describe("Accessibilità degli stati aperti", () => {
  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
  const problems = async (page: import("@playwright/test").Page) => {
    const results = await new AxeBuilder({ page })
      .withTags(tags)
      .exclude("[data-testid=demo-phone] .dt-screen")
      .exclude(".site-marquee")
      .analyze();
    return results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  };

  test("menu aperto, sul telefono e sul PC", async ({ page }) => {
    await page.goto("/it");
    const desktop = page.getByTestId("site-mega-for");
    if (await desktop.isVisible()) {
      await desktop.click();
      await expect(desktop).toHaveAttribute("aria-expanded", "true");
    } else {
      await page.getByTestId("site-menu").click();
      for (const group of await page.locator("[data-testid^=site-drawer-]").all()) await group.click();
    }
    expect(await problems(page)).toEqual([]);
  });

  test("modulo Contatti con gli errori in vista", async ({ page }) => {
    await page.goto(sitePath("it", "contact"));
    await page.getByTestId("contact-submit").click();
    await expect(page.locator("[data-testid$=-error]").first()).toBeVisible();
    expect(await problems(page)).toEqual([]);
  });

  test("inizio della registrazione e accesso", async ({ page }) => {
    for (const path of ["/crea", "/accedi", "/entra"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }), path).toBeVisible();
      expect(await problems(page), path).toEqual([]);
    }
  });
});
