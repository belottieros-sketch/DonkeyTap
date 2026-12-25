import { expect, test } from "@playwright/test";

import { login, newInviteCode } from "./editor-helpers";

// Icona Modulo (decisioni di Eros del 2026-12-25, docs/PIANO-MODULO.md): il
// titolare crea un modulo di prenotazione, aggiunge una domanda a scelta e lo
// pubblica; il visitatore lo compila dal telefono (consenso e Turnstile); la
// richiesta arriva in Richieste, nel numero del profilo e nel pallino della
// Modalità titolare.

const run = Date.now().toString(36);

test("Modulo: crea, compila da visitatore, ritrova in Richieste", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const slug = `e2e-form-${run}`;
  await page.context().addCookies([
    { name: "dt_lang", value: "it", url: "http://localhost" },
    { name: "dt_ui", value: "it", url: "http://localhost" },
  ]);
  await login(page, `form-${run}@test.donkeytap.local`, await newInviteCode());
  await page.getByTestId("welcome-name").fill(`Osteria ${run}`);
  await page.getByTestId("welcome-contract").check();
  await page.getByTestId("welcome-form").locator("button[type=submit]").click();
  await page.getByTestId("template-restaurant").check();
  await page.getByTestId("page-name").fill(`Osteria ${run}`);
  await page.getByTestId("page-slug").fill(slug);
  await page.getByTestId("new-page-form").locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/app\/p\/[0-9a-f-]{36}$/);
  const profileUrl = new URL(page.url()).pathname;

  // Nuova icona Modulo, tipo prenotazione.
  await page.goto(`${profileUrl}/icone/nuova`);
  await page.getByTestId("kind-form").click();
  await page.getByTestId("tile-label").filter({ visible: true }).fill("Prenota");
  await page.getByTestId("form-kind-booking").check();
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(page).toHaveURL(/\/modulo\/[0-9a-f-]{36}$/);
  const formUrl = new URL(page.url()).pathname;
  const tileId = formUrl.split("/").pop()!;
  await expect(page.getByTestId("form-question")).toHaveCount(7);

  // Domanda in più: scelta, obbligatoria.
  await page.getByTestId("form-add-question").click();
  await page.getByTestId("question-label").fill("Dove preferisci?");
  await page.getByTestId("question-type").selectOption("choice");
  await page.getByTestId("question-options").fill("Sala\nTerrazza");
  await page.getByTestId("question-required").check();
  await page.getByTestId("question-form").locator("button[type=submit]").click();
  await expect(page).toHaveURL(new RegExp(`${formUrl}$`));
  await expect(page.getByTestId("form-question")).toHaveCount(8);

  await page.getByTestId("form-thanks").fill("Grazie! Ti chiamiamo per confermare.");
  await page.getByTestId("form-texts").locator("button[type=submit]").click();
  await expect(page.getByTestId("form-texts").getByTestId("form-ok")).toBeVisible();

  // Email di avviso (gli avvisi partono solo con le chiavi su Vercel).
  await page.getByTestId("form-requests").click();
  await page.getByTestId("notify-email").fill("titolare@example.com");
  await page.getByTestId("notify-form").locator("button[type=submit]").click();
  await expect(page.getByTestId("notify-form").getByTestId("form-ok")).toBeVisible();
  await expect(page.getByTestId("requests-count")).toContainText("Ancora nessuna richiesta");

  await page.goto(profileUrl);
  await page.getByTestId("hub-publish").click();
  await expect(page.getByTestId("hub-status")).toHaveAttribute("data-status", "published");

  // Visitatore, senza sessione.
  const visitor = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await visitor.addCookies([{ name: "dt_lang", value: "it", url: "http://localhost" }]);
  const guest = await visitor.newPage();
  await guest.goto(`/${slug}`);
  await guest.locator(`a[href*="/i/${tileId}"]`).first().click();
  await expect(guest.getByTestId("form-view")).toBeVisible();

  // Senza risposte e senza consenso: errori sui campi, nessun invio.
  await expect(guest.getByTestId("form-view").locator("input[name=turnstile]")).not.toHaveValue("", { timeout: 20_000 });
  await guest.getByTestId("form-submit").click();
  await expect(guest.getByTestId("form-error-name")).toBeVisible();
  await expect(guest.getByTestId("form-error-consent")).toBeVisible();

  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  await guest.getByTestId("form-field-name").fill("Ana López");
  await guest.getByTestId("form-field-phone").fill("+34 600 123 456");
  await guest.getByTestId("form-field-date").fill(tomorrow);
  await guest.getByTestId("form-field-time").fill("21:00");
  await guest.getByTestId("form-field-people").fill("4");
  await guest.getByTestId("form-field-q1").selectOption("1");
  await guest.getByTestId("form-consent").check();
  await expect(guest.getByTestId("form-view").locator("input[name=turnstile]")).not.toHaveValue("", { timeout: 20_000 });
  await guest.getByTestId("form-submit").click();
  await expect(guest.getByTestId("form-done")).toContainText("Ti chiamiamo per confermare");
  const width = await guest.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
  await visitor.close();

  // Titolare: il numero delle nuove, la richiesta, il pallino.
  await page.goto(profileUrl);
  await expect(page.getByTestId("hub-requests-new")).toHaveText("1");
  await page.getByTestId("hub-requests").click();
  const request = page.getByTestId("request").first();
  await expect(request).toHaveAttribute("data-status", "new");
  await expect(request).toContainText("Ana López");
  await expect(request).toContainText("Terrazza");
  await expect(request).toContainText("Prenota");

  await page.goto(`/${slug}`);
  await expect(page.getByTestId("owner-badge")).toHaveText("1");

  await page.goto(`${profileUrl}/richieste`);
  await page.getByTestId("request-read").click();
  await expect(page.getByTestId("request").first()).toHaveAttribute("data-status", "read");
  const csv = await page.request.get(`${profileUrl}/richieste/csv`);
  expect(csv.status()).toBe(200);
  expect(await csv.text()).toContain("Ana López");
  await page.getByTestId("request-close").click();
  await expect(page.getByTestId("request").first()).toHaveAttribute("data-status", "closed");
});
