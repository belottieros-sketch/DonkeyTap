import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";

// T1: schermata pubblica. Criterio di chiusura (CLAUDE.md): a 360 px nessuno
// scorrimento orizzontale, anche con testi in russo.
// T1.5: stile Vetro, griglia 4×6 a pagine, sfondi e loghi dei servizi
// (docs/PIANO-GRAFICA.md).

const TEMPLATES = [
  { slug: "trattoria-del-molo", model: "ristorante" },
  { slug: "casa-atlantico", model: "casa vacanza" },
  { slug: "comune-di-esempio", model: "Comune" },
  { slug: "laura-esempio", model: "persona" },
  { slug: "solar-esempio", model: "azienda" },
] as const;
const LANGS = ["es", "en", "it", "de", "ru"] as const;

async function horizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

// L'avvio con il logo (0,8 s alla prima apertura) ha i suoi test: negli altri
// la sessione risulta già aperta, così l'avvio non copre la schermata.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem("dt_splash", "1");
    } catch {}
  });
});

async function openScreen(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByTestId("profile-name")).toBeVisible();
}

test.describe("T1: 5 modelli × 5 lingue a 360 px", () => {
  for (const { slug, model } of TEMPLATES) {
    for (const lang of LANGS) {
      test(`${model} in ${lang}: nessuno scorrimento orizzontale`, async ({ page }) => {
        await openScreen(page, `/${slug}?lang=${lang}`);
        await expect(page.locator("[data-screen]")).toHaveAttribute("lang", lang);
        await expect(page.getByTestId("tile-grid").locator("li").first()).toBeVisible();
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
      });
    }
  }
});

test.describe("T1: struttura e accessibilità", () => {
  test("griglia a 4 colonne con il nome sotto ogni icona", async ({ page }) => {
    await openScreen(page, "/trattoria-del-molo?lang=it");
    const tiles = page.getByTestId("tile-grid").locator("section").first().locator("li");
    // Prima pagina: riquadro e avviso sopra, poi 6 righe piene (5 sui telefoni bassi).
    const total = await page.getByTestId("tile-grid").locator("li").count();
    // Le righe si ricalcolano nel browser dopo il primo disegno: si aspetta che coincidano.
    await expect
      .poll(async () => {
        const rows = Number(await page.getByTestId("tile-grid").getAttribute("data-rows"));
        return rows >= 5 && (await tiles.count()) === Math.min(rows * 4, total);
      })
      .toBe(true);
    const tops = await tiles.evaluateAll((items) => items.map((li) => Math.round(li.getBoundingClientRect().top)));
    expect(tops.filter((top) => top === tops[0])).toHaveLength(4);
    await expect(tiles.first()).toContainText("Menù");
  });

  test("aree toccabili di almeno 44 px", async ({ page }) => {
    await openScreen(page, "/trattoria-del-molo?lang=de");
    const small = await page.locator("[data-screen] a, [data-screen] button, [data-screen] select").evaluateAll((els) =>
      els
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { text: el.textContent?.trim() ?? el.tagName, w: r.width, h: r.height };
        })
        .filter((r) => (r.w > 0 || r.h > 0) && (r.w < 44 || r.h < 44)),
    );
    expect(small).toEqual([]);
  });

  for (const { slug, model } of TEMPLATES) {
    test(`${model}: nessun errore di accessibilità (axe, WCAG 2.2 AA)`, async ({ page }) => {
      await openScreen(page, `/${slug}?lang=ru`);
      // Attende la fine dell'animazione d'ingresso delle icone.
      await page.waitForTimeout(400);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .exclude("nextjs-portal")
        .analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    });
  }

  test("tema scuro secondo il telefono", async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: "dark", viewport: { width: 360, height: 740 } });
    const page = await context.newPage();
    await openScreen(page, "/casa-atlantico?lang=en");
    const background = await page.locator(".dt-phone").evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(background).toBe("rgb(11, 15, 20)");
    // Di notte le piastrelle delle icone nostre sono di vetro scuro.
    const tile = await page.locator(".dt-glyph-own").first().evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(tile).toBe("rgba(22, 27, 36, 0.86)");
    const results = await new AxeBuilder({ page }).withTags(["wcag2aa"]).exclude("nextjs-portal").analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
    await context.close();
  });

  test("animazioni spente con 'riduci movimento'", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 360, height: 740 } });
    const page = await context.newPage();
    await openScreen(page, "/trattoria-del-molo");
    const duration = await page
      .getByTestId("tile-grid")
      .locator("li")
      .first()
      .evaluate((el) => getComputedStyle(el).animationDuration);
    expect(Number.parseFloat(duration)).toBeLessThan(0.001);
    await context.close();
  });
});

test.describe("T1.5: stile Vetro", () => {
  test("stessa forma delle icone in tutti i profili", async ({ page }) => {
    const radii = new Set<string>();
    for (const slug of ["trattoria-del-molo", "comune-di-esempio", "laura-esempio", "solar-esempio"]) {
      await openScreen(page, `/${slug}?lang=it`);
      radii.add(await page.locator(".dt-glyph").first().evaluate((el) => getComputedStyle(el).borderRadius));
    }
    expect(radii.size).toBe(1);
  });

  test("pagine da sfogliare: puntini, frecce della tastiera, 24 icone al massimo", async ({ page }) => {
    await openScreen(page, "/trattoria-del-molo?lang=it");
    const grid = page.getByTestId("tile-grid");
    const pages = grid.locator(":scope > section");
    // 30 icone: 24 + 6 con 6 righe, 20 + 10 con 5 (telefono di prova 360×740).
    await expect(pages).toHaveCount(2);
    await expect
      .poll(async () => (await pages.nth(0).locator("li").count()) === Number(await grid.getAttribute("data-rows")) * 4)
      .toBe(true);
    const rows = Number(await grid.getAttribute("data-rows"));
    await expect(pages.nth(1).locator("li")).toHaveCount(30 - rows * 4);
    for (const p of await pages.all()) expect(await p.locator("li").count()).toBeLessThanOrEqual(24);

    const dots = page.getByTestId("page-dots").getByRole("button");
    await expect(dots).toHaveCount(2);
    await expect(dots.first()).toHaveAttribute("aria-current", "true");
    await expect(dots.nth(1)).toHaveAccessibleName("Pagina 2 di 2");

    await dots.nth(1).click();
    await expect(grid).toHaveAttribute("data-page", "1");
    await expect(dots.nth(1)).toHaveAttribute("aria-current", "true");
    await expect(pages.nth(1).getByRole("link", { name: /Opinioni/ })).toBeInViewport();

    await page.getByRole("link", { name: /Opinioni/ }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(grid).toHaveAttribute("data-page", "0");
    await expect(page.getByTestId("profile-name")).toBeInViewport();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });

  test("una sola pagina: nessun puntino", async ({ page }) => {
    await openScreen(page, "/laura-esempio?lang=it");
    await expect(page.getByTestId("tile-grid").locator(":scope > section")).toHaveCount(1);
    await expect(page.getByTestId("page-dots")).toHaveCount(0);
  });

  test("sfondo dalla raccolta, testi scuri sulle foto chiare", async ({ page }) => {
    await openScreen(page, "/trattoria-del-molo");
    await expect(page.getByTestId("wall").locator("img")).toHaveAttribute("src", "/sfondi/bistrot-giardino.webp");
    await expect(page.locator(".dt-phone")).toHaveAttribute("data-tone", "dark");

    await openScreen(page, "/vuoto-esempio?lang=es");
    await expect(page.locator(".dt-phone")).toHaveAttribute("data-tone", "light");
    const color = await page.getByTestId("profile-name").evaluate((el) => getComputedStyle(el).color);
    expect(color).toBe("rgb(17, 24, 39)");
  });

  test("loghi dei servizi come le icone ufficiali delle app", async ({ page }) => {
    await openScreen(page, "/trattoria-del-molo?lang=it");
    const whatsapp = page.getByTestId("tile-grid").locator('[data-service="whatsapp"]');
    await expect(whatsapp.locator("img")).toHaveAttribute("src", "/brand/whatsapp.svg");
    expect(await whatsapp.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(37, 211, 102)");
    // Nessun logo Amazon finché manca il permesso scritto.
    await expect(page.locator('img[src*="amazon"]')).toHaveCount(0);
    // Tutti i file dei loghi esistono.
    for (const src of await page.locator(".dt-glyph-brand img").evaluateAll((imgs) => imgs.map((i) => i.getAttribute("src")))) {
      expect((await page.request.get(src!)).status(), src!).toBe(200);
    }
  });

  test("di notte i marchi su fondo bianco passano al vetro scuro", async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: "dark", viewport: { width: 360, height: 740 } });
    const page = await context.newPage();
    await openScreen(page, "/trattoria-del-molo?lang=it");
    const google = page.locator('[data-service="google_reviews"]');
    expect(await google.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(22, 27, 36, 0.86)");
    const whatsapp = page.getByTestId("tile-grid").locator('[data-service="whatsapp"]');
    expect(await whatsapp.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(37, 211, 102)");
    await context.close();
  });
});

test.describe("T1: azioni", () => {
  test("barra in basso: Chiama, WhatsApp e Condividi", async ({ page }) => {
    await openScreen(page, "/trattoria-del-molo?lang=it");
    const bar = page.getByTestId("action-bar");
    await expect(bar.getByTestId("action-phone")).toHaveAttribute("href", "tel:+34600000001");
    await expect(bar.getByTestId("action-whatsapp")).toHaveAttribute("href", "https://wa.me/34600000001");
    await expect(bar.getByTestId("action-share")).toHaveText("Condividi");
    const box = await bar.boundingBox();
    expect(box && box.y + box.height).toBeCloseTo(740, 0);
  });

  // Condividi (2026-12-25): QR grande da far inquadrare e link per WhatsApp, Telegram, SMS, email.
  test("Condividi apre il QR e i link per i messaggi; Copia il link e Esc per chiudere", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "share", { value: undefined });
    });
    await openScreen(page, "/laura-esempio?lang=it");
    await page.getByTestId("action-share").click();
    const sheet = page.getByTestId("share-sheet");
    await expect(sheet).toBeVisible();
    await expect(sheet.locator("[data-testid=share-qr] svg")).toBeVisible();
    await expect(sheet.getByTestId("share-url")).toHaveText(/\/laura-esempio$/);
    await expect(sheet.getByTestId("share-whatsapp")).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=.*%2Flaura-esempio$/);
    await expect(sheet.getByTestId("share-telegram")).toHaveAttribute("href", /^https:\/\/t\.me\/share\/url\?url=/);
    await expect(sheet.getByTestId("share-sms")).toHaveAttribute("href", /^sms:\?&body=/);
    await expect(sheet.getByTestId("share-email")).toHaveAttribute("href", /^mailto:\?subject=/);
    await expect(sheet.getByTestId("share-more")).toHaveCount(0);
    await sheet.getByTestId("share-copy").click();
    await expect(sheet.getByTestId("share-note")).toHaveText("Link copiato");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/laura-esempio$/);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
  });

  test("i link esterni si aprono in un'altra finestra e sono solo https", async ({ page }) => {
    await openScreen(page, "/solar-esempio");
    const hrefs = await page.locator("[data-screen] a[href]").evaluateAll((els) => els.map((a) => a.getAttribute("href") ?? ""));
    for (const href of hrefs) expect(href).toMatch(/^(https:\/\/|tel:\+|mailto:|\/|\/esempi\/)/);
    await expect(page.locator('a[data-tile-type="link"]').first()).toHaveAttribute("target", "_blank");
  });

  test("pannello interno con tasto indietro", async ({ page }) => {
    await openScreen(page, "/trattoria-del-molo?lang=it");
    await page.getByRole("link", { name: "Menù" }).click();
    await expect(page).toHaveURL(/\/trattoria-del-molo\/i\/[0-9a-f-]{36}\?lang=it$/);
    await expect(page.getByRole("heading", { level: 1, name: "Menù" })).toBeVisible();
    await expect(page.locator("article").getByText(/Tiramisù della casa/)).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await page.getByTestId("panel-back").click();
    await expect(page).toHaveURL(/\/trattoria-del-molo\?lang=it$/);
    await expect(page.getByTestId("tile-grid")).toBeVisible();
  });

  test("niente selettore di lingua: vale la lingua scelta in Rubrica (cookie) o del telefono", async ({ page, context, baseURL }) => {
    await openScreen(page, "/casa-atlantico");
    await expect(page.getByTestId("language-switcher")).toHaveCount(0);
    await context.addCookies([{ name: "dt_lang", value: "ru", url: baseURL! }]);
    await page.goto("/casa-atlantico");
    await expect(page.getByTestId("action-share")).toHaveText("Поделиться");
    await expect(page.getByTestId("profile-name")).toContainText("Каса Атлантико");
  });

  test("contenuto senza traduzione: lingua predefinita del profilo, con lang corretto", async ({ page }) => {
    // Il Comune di esempio non ha l'italiano: interfaccia in italiano, contenuti in spagnolo.
    await openScreen(page, "/comune-di-esempio?lang=it");
    await expect(page.getByTestId("action-share")).toHaveText("Condividi");
    await expect(page.getByTestId("profile-name").locator("[lang=es]")).toHaveText("Ayuntamiento de Ejemplo");
  });
});

test.describe("T1/T2: case vacanza (C2, C3)", () => {
  test("una sola schermata per casa, senza Prenota di partenza", async ({ page }) => {
    await openScreen(page, "/casa-atlantico?lang=en");
    // C3: il modello parte senza "Prenota" (lo aggiunge il proprietario, se vuole).
    await expect(page.getByRole("link", { name: /^Book\b/ })).toHaveCount(0);
    const html = await page.content();
    expect(html).not.toContain("/s/");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    // C2: il vecchio indirizzo della seconda schermata non esiste più.
    const old = await page.goto("/casa-atlantico/s/esempio-ospiti-diretti-atlantico");
    expect(old?.status()).toBe(404);
  });
});

test.describe("T1: stati della schermata", () => {
  test("caricamento: scheletro poi contenuto", async ({ page }) => {
    await page.goto("/trattoria-del-molo");
    await expect(page.getByTestId("profile-name")).toBeVisible();
    await expect(page.getByTestId("screen-skeleton")).toHaveCount(0);
  });

  test("profilo vuoto", async ({ page }) => {
    await openScreen(page, "/vuoto-esempio?lang=es");
    await expect(page.getByTestId("empty-state")).toContainText("Página en preparación");
  });

  test("profilo sospeso", async ({ page }) => {
    await page.goto("/sospeso-esempio?lang=it");
    await expect(page.getByTestId("status-suspended")).toContainText("Pagina non disponibile");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("non trovato, anche per una bozza", async ({ page }) => {
    for (const slug of ["non-esiste-davvero", "bozza-esempio"]) {
      await page.goto(`/${slug}?lang=en`);
      await expect(page.getByTestId("status-not_found")).toContainText("Page not found");
    }
  });

  test("slug cambiato: il vecchio indirizzo porta al nuovo", async ({ page }) => {
    await page.goto("/vecchia-trattoria");
    await expect(page).toHaveURL(/\/trattoria-del-molo$/);
    await expect(page.getByTestId("profile-name")).toBeVisible();
  });

  test("connessione assente: avviso in pagina", async ({ page, context }) => {
    await openScreen(page, "/laura-esempio?lang=it");
    await context.setOffline(true);
    await expect(page.getByTestId("offline-banner")).toContainText("Sei offline");
    await context.setOffline(false);
    await expect(page.getByTestId("offline-banner")).toHaveAttribute("data-offline", "false");
  });

  test("su computer la schermata resta centrata a larghezza telefono", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await openScreen(page, "/trattoria-del-molo");
    const box = await page.locator(".dt-phone").boundingBox();
    expect(box?.width).toBeLessThanOrEqual(448);
    expect(Math.round((box?.x ?? 0) + (box?.width ?? 0) / 2)).toBe(640);
    await context.close();
  });
});

// Pagina senza la sessione già aperta, con le stesse impostazioni del progetto
// (telefono 360 px, indirizzo di base).
async function freshPage(browser: Browser, extra: BrowserContextOptions = {}) {
  const { viewport, baseURL, isMobile, hasTouch, deviceScaleFactor, userAgent, locale } = test.info().project.use;
  const context = await browser.newContext({ viewport, baseURL, isMobile, hasTouch, deviceScaleFactor, userAgent, locale, ...extra });
  return { context, page: await context.newPage() };
}

test.describe("T1.5: marchio DonkeyTap nella versione gratuita", () => {
  test("fascia sopra la barra con il logo, porta a 'Crea la tua pagina'", async ({ page }) => {
    await openScreen(page, "/trattoria-del-molo?lang=it");
    // Telefoni bassi (sotto 800 px): il marchio sta sotto i puntini; più alti: sopra la barra.
    const strip = page.locator('[data-testid^="brand-strip"]:visible');
    await expect(strip).toBeVisible();
    await expect(strip).toHaveAttribute("aria-label", "Crea la tua pagina con DonkeyTap");
    // Foto scura: logo negativo.
    await expect(strip.locator("img.dt-logo-on-dark")).toBeVisible();
    await expect(strip.locator("img.dt-logo-on-light")).toBeHidden();
    const box = await strip.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await strip.click();
    await expect(page).toHaveURL(/\/crea\?lang=it$/);
    await expect(page.getByTestId("create-title")).toHaveText("Crea la tua pagina");
  });

  test("su foto chiara il logo chiaro; c'è anche nella casa vacanza", async ({ page }) => {
    await openScreen(page, "/vuoto-esempio?lang=it");
    await expect(page.locator('[data-testid^="brand-strip"]:visible img.dt-logo-on-light')).toBeVisible();
    await openScreen(page, "/casa-atlantico?lang=it");
    await expect(page.locator('[data-testid^="brand-strip"]:visible')).toHaveCount(1);
  });

  test("con il modulo 'Senza marchio' niente fascia e niente avvio", async ({ browser }) => {
    const { context, page } = await freshPage(browser);
    await openScreen(page, "/solar-esempio?lang=it");
    await expect(page.locator('[data-testid^="brand-strip"]')).toHaveCount(0);
    await expect(page.getByTestId("brand-splash")).toHaveCount(0);
    await context.close();
  });

  test("avvio di 0,8 s solo alla prima apertura della sessione", async ({ browser }) => {
    const { context, page } = await freshPage(browser);
    await page.goto("/trattoria-del-molo?lang=it");
    const splash = page.getByTestId("brand-splash");
    await expect(splash).toBeVisible();
    await expect(splash).toHaveAttribute("aria-hidden", "true");
    await expect(splash).toBeHidden({ timeout: 2000 });
    await page.reload();
    await expect(page.getByTestId("profile-name")).toBeVisible();
    await expect(splash).toBeHidden();
    await context.close();
  });

  test("con 'riduci movimento' l'avvio non compare", async ({ browser }) => {
    const { context, page } = await freshPage(browser, { reducedMotion: "reduce" });
    await page.goto("/trattoria-del-molo?lang=it");
    await expect(page.getByTestId("profile-name")).toBeVisible();
    await expect(page.getByTestId("brand-splash")).toBeHidden();
    await context.close();
  });

  test("'Crea la tua pagina' in russo senza scorrimento orizzontale", async ({ page }) => {
    await page.goto("/crea?lang=ru");
    await expect(page.getByTestId("create-title")).toHaveText("Создайте свою страницу");
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
});

test.describe("T1.5: Wi-Fi (C4), Salva e barra scelta dal titolare", () => {
  test("il Wi-Fi apre la scheda con rete, password e Copia la password", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openScreen(page, "/casa-atlantico?lang=it");
    await page.getByRole("link", { name: "Wi-Fi" }).click();
    await expect(page).toHaveURL(/\/casa-atlantico\/i\/[0-9a-f-]{36}\?lang=it$/);
    await expect(page.getByTestId("wifi-ssid")).toHaveText("CasaAtlantico_Ejemplo");
    await expect(page.getByTestId("wifi-password")).toHaveText("ejemplo-2027");
    await page.getByTestId("wifi-copy").click();
    await expect(page.getByRole("status").filter({ hasText: "Password copiata" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("ejemplo-2027");
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });

  test("barra: Chiama, WhatsApp, Salva, Condividi; Salva scarica il contatto senza codici", async ({ page }) => {
    await openScreen(page, "/trattoria-del-molo?lang=it");
    const bar = page.getByTestId("action-bar");
    await expect(bar.locator(".dt-action")).toHaveCount(4);
    await bar.getByTestId("action-save").click();
    const sheet = page.getByTestId("save-sheet");
    await expect(sheet.getByRole("heading")).toContainText("Salva");
    await expect(sheet.getByTestId("save-app")).toHaveAttribute("href", "/rubrica?salva=trattoria-del-molo");
    const [download] = await Promise.all([page.waitForEvent("download"), sheet.getByTestId("save-phone").click()]);
    expect(download.suggestedFilename()).toBe("trattoria-del-molo.vcf");
    const card = await (await page.request.get("/casa-atlantico/contatto")).text();
    expect(card).toContain("BEGIN:VCARD");
    expect(card).not.toContain("ejemplo-2027");
    expect(card).not.toContain("CasaAtlantico_Ejemplo");
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(bar.getByTestId("action-save")).toBeFocused();
  });

  test("la scheda Salva in russo resta dentro i 360 px", async ({ page }) => {
    await openScreen(page, "/casa-atlantico?lang=ru");
    await page.getByTestId("action-save").click();
    await expect(page.getByTestId("save-sheet")).toContainText("Сохранить в телефоне");
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
});

// Indirizzi corti (fase A, docs/PIANO-SITO.md): il vecchio /p/{nome} porta per sempre a /{nome}.
test("il vecchio indirizzo /p/ porta a quello corto", async ({ page, request }) => {
  const res = await request.get("/p/trattoria-del-molo?lang=it", { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers()["location"]).toMatch(/\/trattoria-del-molo\?lang=it$/);
  await page.goto("/p/trattoria-del-molo");
  await expect(page).toHaveURL(/\/trattoria-del-molo$/);
  await expect(page.getByTestId("profile-name")).toBeVisible();
});

// Telefoni bassi (decisioni di Eros del 2026-12-24): il marchio resta sempre in
// vista sopra la barra; se 6 righe non ci stanno la pagina ne ha 5 e la
// schermata non scorre in verticale.
test("telefono basso: meno righe, marchio in vista, niente coperto", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/trattoria-del-molo?lang=it");
  await expect(page.getByTestId("brand-strip")).toBeVisible();
  await expect(page.getByTestId("tile-grid")).not.toHaveAttribute("data-rows", "6");
  const rows = Number(await page.getByTestId("tile-grid").getAttribute("data-rows"));
  const first = page.locator(".dt-page").first().locator(".dt-grid > li");
  await expect(first).toHaveCount(rows * 4);
  // L'ultima icona della prima pagina finisce sopra il marchio.
  const last = await first.last().boundingBox();
  const brand = await page.getByTestId("brand-strip").boundingBox();
  expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(brand?.y ?? 0);
  await page.setViewportSize({ width: 390, height: 900 });
  await expect(page.getByTestId("tile-grid")).toHaveAttribute("data-rows", "6");
  await expect(page.getByTestId("brand-strip")).toBeVisible();
});
