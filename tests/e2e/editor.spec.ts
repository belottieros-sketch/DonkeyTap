import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { login, newInviteCode, noHorizontalScroll, PNG } from "./editor-helpers";

// T2: dal telefono (360 px) un titolare invitato entra con il codice via email,
// accetta il contratto (C3), crea una pagina da modello, aggiunge un'icona,
// carica il logo e pubblica. Un secondo account non vede né modifica la bozza.
// Serve il Supabase locale (codici d'invito con la chiave segreta, email da Mailpit).

test.skip(!!process.env.E2E_BASE_URL, "Solo con il Supabase locale");
test.describe.configure({ mode: "serial" });

const run = randomUUID().slice(0, 8);
const ownerEmail = `titolare-${run}@test.donkeytap.local`;
const slug = `e2e-${run}`;
let profileUrl = "";

test("senza invito non si entra: l'email sconosciuta non riceve un account", async ({ page }) => {
  await page.goto("/accedi");
  await page.getByTestId("email-input").fill(`sconosciuto-${run}@test.donkeytap.local`);
  await page.getByTestId("email-form").locator("button[type=submit]").click();
  await expect(page.getByTestId("form-error")).toBeVisible();
  await expect(page.getByTestId("code-form")).toHaveCount(0);
});

test("T2: invito, contratto, nuova pagina, icona, logo, pubblica", async ({ page }) => {
  test.setTimeout(120_000);
  await page.context().addCookies([
    { name: "dt_lang", value: "it", url: "http://localhost" },
    { name: "dt_ui", value: "it", url: "http://localhost" },
  ]);
  const invite = await newInviteCode();

  await login(page, ownerEmail, invite);
  await expect(page).toHaveURL(/\/app\/benvenuto/);
  await expect(page.getByTestId("welcome-invite")).toHaveValue(invite);
  await page.getByTestId("welcome-name").fill(`Ristorante ${run}`);
  await page.getByTestId("welcome-contract").check();
  await page.getByTestId("welcome-form").locator("button[type=submit]").click();

  await expect(page).toHaveURL(/\/app\/nuova/);
  await noHorizontalScroll(page);
  await page.getByTestId("template-restaurant").check();
  await page.getByTestId("page-name").fill(`Trattoria ${run}`);
  await page.getByTestId("page-slug").fill(slug);
  await page.getByTestId("new-page-form").locator("button[type=submit]").click();

  await expect(page).toHaveURL(/\/app\/p\/[0-9a-f-]{36}$/);
  profileUrl = new URL(page.url()).pathname;
  await expect(page.getByTestId("hub-status")).toHaveAttribute("data-status", "draft");
  await noHorizontalScroll(page);

  // Icona: telefono, anche nella barra.
  await page.getByTestId("hub-tiles").click();
  await page.getByTestId("add-tile").click();
  await page.getByTestId("kind-phone").click();
  await page.getByTestId("tile-label").fill("Chiama");
  await page.getByTestId("tile-value").fill("+34 600 11 22 33");
  await page.getByTestId("tile-in-bar").check();
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(page.getByTestId("tile-row")).toHaveCount(1);
  await noHorizontalScroll(page);

  // (la pagina precedente resta nascosta nel DOM: si usano solo i campi visibili.)
  // Scheda con pulsanti Chiama (Comuni): numero breve, e un riquadro nuovo compare scrivendo nell'ultimo.
  await page.getByTestId("add-tile").click();
  await page.getByTestId("kind-panel").click();
  await expect(page).toHaveURL(/\/icone\/nuova\/panel$/);
  await page.getByTestId("tile-label").filter({ visible: true }).fill("Numeri utili");
  await page.getByTestId("tile-body").filter({ visible: true }).fill("Emergenze e uffici");
  await expect(page.getByTestId("button-row-1")).toBeVisible();
  await expect(page.getByTestId("button-row-2")).toBeHidden();
  await page.locator("input[name=button_label_1]").fill("Emergenze");
  await page.locator("input[name=button_href_1]").fill("tel:112");
  await expect(page.getByTestId("button-row-2")).toBeVisible();
  await expect(page.getByTestId("button-row-3")).toBeHidden();
  await page.getByRole("button", { name: "Salva" }).click();
  // T5: una scheda nuova prosegue con i suoi blocchi.
  await expect(page).toHaveURL(/\/scheda\/[0-9a-f-]{36}$/);
  await page.goto(`${profileUrl}/icone`);
  await expect(page.getByTestId("tile-row")).toHaveCount(2);

  // Logo: rimpicciolito nel browser e caricato nello spazio del profilo.
  await page.goto(`${profileUrl}/dati`);
  await expect(page.getByTestId("details-form")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByTestId("logo-input").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByTestId("logo-preview")).toHaveAttribute("src", /\/storage\/v1\/object\/public\/logos\//, { timeout: 15_000 });

  // Prima di pubblicare: la pagina pubblica non esiste, l'anteprima sì.
  const draft = await page.request.get(`/${slug}`);
  expect(await draft.text()).not.toContain(`Trattoria ${run}`);
  await page.goto(`${profileUrl}/anteprima`);
  await expect(page.getByTestId("preview-banner")).toBeVisible();
  await expect(page.getByTestId("profile-name")).toHaveText(`Trattoria ${run}`);
  await expect(page.getByTestId("profile-logo")).toBeVisible();

  await page.goto(profileUrl);
  await expect(page.getByTestId("hub-share-draft")).toBeVisible();
  await page.getByTestId("hub-publish").click();
  await expect(page.getByTestId("hub-status")).toHaveAttribute("data-status", "published");
  // Condividi dall'editor: QR e link per WhatsApp, pronti appena la pagina è pubblicata.
  await expect(page.locator("[data-testid=hub-share-links-qr] svg")).toBeVisible();
  await expect(page.getByTestId("hub-share-links-whatsapp")).toHaveAttribute("href", new RegExp(`%2F${slug}$`));

  await page.goto(`/${slug}`);
  await expect(page.getByTestId("profile-name")).toHaveText(`Trattoria ${run}`);
  await expect(page.getByTestId("profile-logo")).toBeVisible();
  await expect(page.getByRole("link", { name: "Chiama" }).first()).toHaveAttribute("href", "tel:+34600112233");
});

test("un secondo account non apre né modifica la pagina del primo", async ({ browser }) => {
  test.skip(!profileUrl, "Serve la pagina del test precedente");
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await context.newPage();
  const invite = await newInviteCode();
  await login(page, `secondo-${run}@test.donkeytap.local`, invite);
  await expect(page).toHaveURL(/\/app\/benvenuto/);
  await page.getByTestId("welcome-name").fill(`Altro ${run}`);
  await page.getByTestId("welcome-contract").check();
  await page.getByTestId("welcome-form").locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/app\/nuova/);

  for (const path of [profileUrl, `${profileUrl}/icone`, `${profileUrl}/dati`, `${profileUrl}/anteprima`]) {
    // Con lo streaming la risposta parte prima del controllo: si guarda il contenuto.
    await page.goto(path);
    await expect(page.getByText(`Trattoria ${run}`), path).toHaveCount(0);
    await expect(page.getByTestId("hub-name")).toHaveCount(0);
    await expect(page.getByTestId("profile-name")).toHaveCount(0);
  }
  await context.close();
});
