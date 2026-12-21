import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { login, newInviteCode, noHorizontalScroll } from "./editor-helpers";

// T5 (C1): schede a blocchi dal telefono (360 px). Un Comune crea la scheda
// "Uffici", ci aggiunge contatti, orari e calendario; il visitatore tocca un
// numero, vede i giorni chiusi e legge la scheda anche in russo senza
// scorrimento orizzontale. Un secondo account non apre i blocchi del primo.

test.skip(!!process.env.E2E_BASE_URL, "Solo con il Supabase locale");
test.describe.configure({ mode: "serial" });

const run = randomUUID().slice(0, 8);
const slug = `e2e-blocchi-${run}`;
let panelUrl = "";

test("T5: scheda a blocchi dal telefono e lettura in due lingue", async ({ page }) => {
  test.setTimeout(150_000);
  await page.context().addCookies([
    { name: "dt_lang", value: "it", url: "http://localhost" },
    { name: "dt_ui", value: "it", url: "http://localhost" },
  ]);
  await login(page, `blocchi-${run}@test.donkeytap.local`, await newInviteCode());
  await expect(page).toHaveURL(/\/app\/benvenuto/);
  await page.getByTestId("welcome-name").fill(`Comune ${run}`);
  await page.getByTestId("welcome-contract").check();
  await page.getByTestId("welcome-form").locator("button[type=submit]").click();

  await expect(page).toHaveURL(/\/app\/nuova/);
  await page.getByTestId("template-municipality").check();
  await page.getByTestId("page-name").fill(`Comune ${run}`);
  await page.getByTestId("page-slug").fill(slug);
  await page.getByTestId("new-page-form").locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/app\/p\/[0-9a-f-]{36}$/);
  const profileUrl = new URL(page.url()).pathname;
  // La pagina precedente resta nascosta nel DOM: si usano solo i campi visibili.
  const form = () => page.getByTestId("block-form").filter({ visible: true });

  // Scheda senza testo: dopo il salvataggio si aprono i suoi blocchi.
  await page.goto(`${profileUrl}/icone/nuova/panel`);
  await page.getByTestId("tile-label").filter({ visible: true }).fill("Uffici");
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(page).toHaveURL(/\/scheda\/[0-9a-f-]{36}$/);
  panelUrl = new URL(page.url()).pathname;
  const tileId = panelUrl.split("/").pop()!;
  await expect(page.getByTestId("editor-block").filter({ visible: true })).toHaveCount(0);
  await noHorizontalScroll(page);

  // Contatti: la seconda riga compare scrivendo nella prima.
  await page.getByTestId("add-block-contacts").click();
  await expect(form().getByTestId("contact-row-2")).toBeHidden();
  await form().locator("input[name=c1_label]").fill("Anagrafe");
  await form().locator("input[name=c1_value]").fill("+39 030 747 9207");
  await expect(form().getByTestId("contact-row-2")).toBeVisible();
  await form().locator("input[name=c2_label]").fill("Emergenze");
  await form().locator("input[name=c2_value]").fill("112");
  await noHorizontalScroll(page);
  await form().locator("button[type=submit]").click();
  await expect(page).toHaveURL(new RegExp(`${panelUrl}$`));
  await expect(page.getByTestId("editor-block").filter({ visible: true })).toHaveCount(1);

  // Orari: prima una fascia a metà (errore, nulla salvato), poi corretta.
  await page.getByTestId("add-block-hours").click();
  await form().getByTestId("block-title").fill("Anagrafe");
  await form().locator("input[name=p1_mon_1_from]").fill("08:30");
  await form().locator("button[type=submit]").click();
  await expect(form()).toContainText("Orario non valido");
  await form().locator("input[name=p1_mon_1_to]").fill("13:30");
  await form().locator("input[name=p1_tue_1_from]").fill("08:30");
  await form().locator("input[name=p1_tue_1_to]").fill("12:30");
  await form().locator("input[name=p1_tue_2_from]").fill("16:30");
  await form().locator("input[name=p1_tue_2_to]").fill("18:30");
  await noHorizontalScroll(page);
  await form().locator("button[type=submit]").click();
  await expect(page).toHaveURL(new RegExp(`${panelUrl}$`));
  await expect(page.getByTestId("editor-block").filter({ visible: true })).toHaveCount(2);

  // Calendario settimanale, poi spostato in cima.
  await page.getByTestId("add-block-weekly").click();
  await form().locator("input[name=w1_label]").fill("Organico");
  await form().locator("select[name=w1_color]").selectOption("brown");
  await form().locator("button[type=submit]").click();
  await expect(page.getByTestId("editor-block").filter({ visible: true })).toHaveCount(3);
  await page.getByTestId("editor-block").filter({ visible: true }).nth(2).getByRole("button", { name: "Sposta su" }).click();
  await expect(page.getByTestId("editor-block").filter({ visible: true }).nth(1)).toHaveAttribute("data-type", "weekly");

  // Modifica di un blocco salvato.
  await page.getByTestId("editor-block").filter({ visible: true }).first().getByRole("link").first().click();
  await form().getByTestId("block-title").fill("Uffici comunali");
  await form().locator("button[type=submit]").click();
  await expect(page.getByTestId("editor-block").filter({ visible: true }).first()).toContainText("Uffici comunali");

  // Pubblica.
  await page.goto(profileUrl);
  await page.getByTestId("hub-publish").click();
  await expect(page.getByTestId("hub-status")).toHaveAttribute("data-status", "published");

  // Visitatore in italiano: numeri da toccare, giorni chiusi, nessuno scorrimento.
  await page.goto(`/p/${slug}/i/${tileId}?lang=it`);
  const blocks = page.getByTestId("panel-blocks").filter({ visible: true });
  await expect(blocks.locator("[data-block]")).toHaveCount(3);
  await expect(blocks.getByRole("link", { name: /Anagrafe/ })).toHaveAttribute("href", "tel:+390307479207");
  await expect(blocks.getByRole("link", { name: /Emergenze/ })).toHaveAttribute("href", "tel:112");
  await expect(blocks.locator("[data-block=hours]")).toContainText("16:30–18:30");
  await expect(blocks.locator("[data-block=hours]")).toContainText("Chiuso");
  await expect(blocks.locator("[data-block=weekly]")).toContainText("Organico");
  await noHorizontalScroll(page);

  // In russo: interfaccia tradotta, contenuti nella lingua del profilo.
  await page.goto(`/p/${slug}/i/${tileId}?lang=ru`);
  const ru = page.getByTestId("panel-blocks").filter({ visible: true });
  await expect(ru.locator("[data-block=hours]")).toContainText("Закрыто");
  await expect(ru.locator("[data-block=hours]")).toContainText(/пн/i);
  await noHorizontalScroll(page);
});

test("T5: un secondo account non apre i blocchi del primo", async ({ page }) => {
  test.setTimeout(60_000);
  test.skip(!panelUrl, "Serve la scheda del test precedente");
  await login(page, `blocchi-altro-${run}@test.donkeytap.local`, await newInviteCode());
  await expect(page).toHaveURL(/\/app\/benvenuto/);
  // Lo streaming risponde 200 anche per "non trovato": conta che non si veda nulla.
  const html = await (await page.request.get(panelUrl)).text();
  expect(html).not.toContain("Anagrafe");
  expect(html).not.toContain("Uffici comunali");
  const edit = await (await page.request.get(`${panelUrl}/0`)).text();
  expect(edit).not.toContain("Uffici comunali");
});
