import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { login, newInviteCode, noHorizontalScroll } from "./editor-helpers";

// T4: menù con allergeni (R1–R4) e lingue. Dal telefono (360 px) il titolare
// crea l'icona Menù, carica il foglio (prima con un errore, poi corretto),
// conferma, segna un piatto esaurito. Il visitatore legge il menù in
// italiano e in russo, filtra gli allergeni. Un secondo account non apre
// il menù del primo.

test.skip(!!process.env.E2E_BASE_URL, "Solo con il Supabase locale");
test.describe.configure({ mode: "serial" });

const run = randomUUID().slice(0, 8);
const slug = `e2e-menu-${run}`;
let menuUrl = "";

const HEADER = "Sezione;Piatto;Descrizione;Prezzo;Allergeni;Disponibile;Sezione (RU);Piatto (RU);Descrizione (RU)";
const sheet = (price: string) =>
  [
    HEADER,
    `Antipasti;Bruschetta;Pane, pomodoro e basilico;${price};1;sì;Закуски;Брускетта;Хлеб, помидоры и базилик`,
    ";Frittura di calamari;;12,50;1, 14;sì;;Жареные кальмары;",
    "Dolci;Tiramisù;Fatto in casa;5;uova, latte;sì;Десерты;Тирамису;Домашний",
  ].join("\n");

test("T4: menù dal foglio, esaurito e lettura in due lingue", async ({ page }) => {
  test.setTimeout(150_000);
  await page.context().addCookies([
    { name: "dt_lang", value: "it", url: "http://localhost" },
    { name: "dt_ui", value: "it", url: "http://localhost" },
  ]);
  await login(page, `menu-${run}@test.donkeytap.local`, await newInviteCode());
  await expect(page).toHaveURL(/\/app\/benvenuto/);
  await page.getByTestId("welcome-name").fill(`Trattoria ${run}`);
  await page.getByTestId("welcome-contract").check();
  await page.getByTestId("welcome-form").locator("button[type=submit]").click();

  await expect(page).toHaveURL(/\/app\/nuova/);
  await page.getByTestId("template-restaurant").check();
  await page.getByTestId("page-name").fill(`Trattoria ${run}`);
  await page.getByTestId("page-slug").fill(slug);
  await page.getByTestId("new-page-form").locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/app\/p\/[0-9a-f-]{36}$/);
  const profileUrl = new URL(page.url()).pathname;

  // Icona Menù: dopo il salvataggio si apre subito la pagina del menù.
  await page.goto(`${profileUrl}/icone/nuova`);
  await page.getByTestId("kind-menu").click();
  await page.getByTestId("tile-label").filter({ visible: true }).fill("Carta");
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(page).toHaveURL(/\/menu\/[0-9a-f-]{36}$/);
  menuUrl = new URL(page.url()).pathname;
  const tileId = menuUrl.split("/").pop()!;
  await noHorizontalScroll(page);

  // Il modello nella lingua del profilo si scarica.
  const template = await page.request.get((await page.getByTestId("template-xlsx").getAttribute("href"))!);
  expect(template.status()).toBe(200);

  // Foglio con un prezzo sbagliato: errore con il numero di riga, nulla salvato.
  await page.getByTestId("menu-file").setInputFiles({ name: "menu.csv", mimeType: "text/csv", buffer: Buffer.from(sheet("sei euro")) });
  await expect(page.getByTestId("import-issue")).toContainText("Riga 2");
  await expect(page.getByTestId("import-confirm")).toHaveCount(0);

  // Foglio corretto: riassunto, poi Conferma.
  await page.getByTestId("menu-file").setInputFiles({ name: "menu.csv", mimeType: "text/csv", buffer: Buffer.from(sheet("6,5")) });
  await expect(page.getByTestId("import-summary")).toHaveText("2 sezioni, 3 piatti");
  await page.getByTestId("import-confirm").click();
  await expect(page.getByTestId("import-message")).toContainText("3 piatti");
  await expect(page.getByTestId("editor-item")).toHaveCount(3);

  // Calamari esauriti con un tocco.
  const calamari = page.getByTestId("editor-item").filter({ hasText: "calamari" });
  await calamari.getByTestId("item-soldout").click();
  await expect(calamari.getByTestId("item-soldout")).toHaveAttribute("aria-pressed", "true");

  // Un piatto a mano, in fondo alla sezione Dolci.
  await page.getByTestId("editor-section").filter({ hasText: "Dolci" }).getByTestId("add-item").click();
  await page.getByTestId("item-name").fill("Panna cotta");
  await page.getByTestId("item-price").fill("4,50");
  await page.getByTestId("allergen-7").check();
  await page.getByTestId("item-form").locator("button[type=submit]").click();
  await expect(page).toHaveURL(new RegExp(`${menuUrl}#s-`));
  await expect(page.getByTestId("editor-section").filter({ hasText: "Dolci" }).getByTestId("editor-item").last()).toContainText("Panna cotta");

  // Pubblica.
  await page.goto(profileUrl);
  await page.getByTestId("hub-publish").click();
  await expect(page.getByTestId("hub-status")).toHaveAttribute("data-status", "published");

  // Visitatore in italiano.
  await page.goto(`/${slug}/i/${tileId}?lang=it`);
  const menu = page.getByTestId("menu");
  await expect(menu.getByTestId("menu-item")).toHaveCount(4);
  await expect(menu.getByTestId("menu-item").first()).toContainText("Bruschetta");
  await expect(menu.getByTestId("menu-price").first()).toHaveText(/6,50\s?€/);
  await expect(menu.getByTestId("menu-item").filter({ hasText: "calamari" }).getByTestId("menu-soldout")).toBeVisible();
  await expect(menu.getByTestId("menu-legend")).toContainText("Glutine");
  await noHorizontalScroll(page);

  // Filtro: senza latte spariscono tiramisù e panna cotta.
  await menu.getByTestId("menu-filter").locator("summary").click();
  await menu.getByTestId("filter-7").check();
  await expect(menu.getByTestId("menu-item").filter({ visible: true })).toHaveCount(2);

  // Visitatore in russo: nomi tradotti; dove manca la traduzione resta l'italiano.
  await page.goto(`/${slug}/i/${tileId}?lang=ru`);
  await expect(page.getByTestId("menu").getByTestId("menu-item").first()).toContainText("Брускетта");
  await expect(page.getByTestId("menu").getByTestId("menu-nav")).toContainText("Десерты");
  await expect(page.getByTestId("menu").getByTestId("menu-item").last()).toContainText("Panna cotta");
  await expect(page.getByTestId("menu").getByTestId("menu-legend")).toContainText("Глютен");
  await noHorizontalScroll(page);
});

test("T4: un secondo account non apre il menù del primo", async ({ page }) => {
  test.setTimeout(60_000);
  test.skip(!menuUrl, "Serve il menù del test precedente");
  await login(page, `menu-altro-${run}@test.donkeytap.local`, await newInviteCode());
  await expect(page).toHaveURL(/\/app\/benvenuto/);
  // Lo streaming risponde 200 anche per "non trovato": conta che non si veda nulla.
  const res = await page.request.get(menuUrl);
  const html = await res.text();
  expect(html).not.toContain("Bruschetta");
  expect(html).not.toContain("Trattoria");
});

test("R1: menù pronto, 4 stili, categoria della sezione e link al menù online", async ({ page }) => {
  test.setTimeout(150_000);
  const own = `e2e-mstyle-${run}`;
  await page.context().addCookies([
    { name: "dt_lang", value: "it", url: "http://localhost" },
    { name: "dt_ui", value: "it", url: "http://localhost" },
  ]);
  await login(page, `mstyle-${run}@test.donkeytap.local`, await newInviteCode());
  await page.getByTestId("welcome-name").fill(`Pizzeria ${run}`);
  await page.getByTestId("welcome-contract").check();
  await page.getByTestId("welcome-form").locator("button[type=submit]").click();
  await page.getByTestId("template-restaurant").check();
  await page.getByTestId("page-name").fill(`Pizzeria ${run}`);
  await page.getByTestId("page-slug").fill(own);
  await page.getByTestId("new-page-form").locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/app\/p\/[0-9a-f-]{36}$/);
  const profileUrl = new URL(page.url()).pathname;
  await page.goto(`${profileUrl}/icone/nuova`);
  await page.getByTestId("kind-menu").click();
  await page.getByTestId("tile-label").filter({ visible: true }).fill("Menù");
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(page).toHaveURL(/\/menu\/[0-9a-f-]{36}$/);
  const editorUrl = new URL(page.url()).pathname;
  const tileId = editorUrl.split("/").pop()!;

  // Menù pronto della pizzeria: piatti senza prezzo, da completare.
  await page.getByTestId("menu-preset").selectOption("pizzeria");
  await page.getByTestId("menu-preset-form").locator("button[type=submit]").click();
  await expect(page.getByTestId("menu-preset-form")).toContainText("Piatti aggiunti");
  await expect(page.getByTestId("editor-item").first()).toBeVisible();
  expect(await page.getByTestId("editor-item").count()).toBeGreaterThan(5);
  await expect(page.getByTestId("editor-section").nth(1)).toContainText("Pizze");

  // Con piatti già presenti, il menù pronto chiede la conferma.
  await page.getByTestId("menu-preset").selectOption("cafe");
  await page.getByTestId("menu-preset-form").locator("button[type=submit]").click();
  await expect(page.getByTestId("menu-preset-form")).toContainText("Sostituisci");
  await expect(page.getByTestId("editor-section").nth(1)).toContainText("Pizze");

  // Stile griglia di foto.
  await page.getByTestId("menu-style-grid").check();
  await page.getByTestId("menu-style-form").locator("button[type=submit]").click();
  await expect(page.getByTestId("menu-style-form")).toContainText("Salvato");

  // La prima sezione diventa «Birre» per categoria, anche se si chiama Antipasti.
  await page.getByTestId("editor-section").first().getByRole("link", { name: /modifica/i }).click();
  await page.getByTestId("section-category").selectOption("beer");
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(page).toHaveURL(new RegExp(`${editorUrl}$`));

  await page.goto(profileUrl);
  await page.getByTestId("hub-publish").click();
  await expect(page.getByTestId("hub-status")).toHaveAttribute("data-status", "published");

  // Visitatore: griglia, il tocco apre il piatto in una finestra.
  await page.goto(`/${own}/i/${tileId}?lang=it`);
  const menu = page.getByTestId("menu");
  await expect(menu).toHaveAttribute("data-menu-style", "grid");
  await menu.locator(".dt-menu-cell").first().click();
  await expect(menu.locator(".dt-menu-pop").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu.locator(".dt-menu-pop").first()).toBeHidden();
  await noHorizontalScroll(page);

  // Menù già online: l'icona della schermata apre quel link.
  await page.goto(editorUrl);
  await page.getByTestId("menu-link").fill("example.com/carta");
  await page.getByTestId("menu-link-form").locator("button[type=submit]").click();
  await expect(page.getByTestId("menu-link-active")).toContainText("https://example.com/carta");
  await expect(page.getByTestId("menu-online-notice")).toBeVisible();
  await page.goto(`/${own}?lang=it`);
  await expect(page.locator(`[data-tile-type="menu"]`).first()).toHaveAttribute("href", "https://example.com/carta");

  // Tolto il link, l'icona torna ad aprire i piatti.
  await page.goto(editorUrl);
  await page.getByTestId("menu-link-remove").click();
  await expect(page.getByTestId("menu-link")).toBeVisible();
  await page.goto(`/${own}?lang=it`);
  await expect(page.locator(`[data-tile-type="menu"]`).first()).toHaveAttribute("href", new RegExp(`/i/${tileId}`));
});
