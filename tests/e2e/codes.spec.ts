import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { login, newInviteCode, noHorizontalScroll } from "./editor-helpers";

// T5 (C1, C2, C4) dal telefono (360 px): una casa nasce con la guida pronta e
// nascosta; il titolare scrive il codice della cassetta, aggiunge il Wi-Fi e
// mette il PIN. L'ospite inquadra il QR Wi-Fi, arriva sul pannello Wi-Fi,
// scrive il PIN e vede password e codici; il file contatto non li contiene.

test.skip(!!process.env.E2E_BASE_URL, "Solo con il Supabase locale");
test.describe.configure({ mode: "serial" });

const run = randomUUID().slice(0, 8);
const slug = `e2e-casa-${run}`;
const PASSWORD = `Wifi-${run}-ok`;
const CODE = `KB-${run.slice(0, 4)}`;
let profileUrl = "";

test("T5: guida pronta, codici col PIN e QR Wi-Fi", async ({ page }) => {
  test.setTimeout(180_000);
  await page.context().addCookies([
    { name: "dt_lang", value: "it", url: "http://localhost" },
    { name: "dt_ui", value: "it", url: "http://localhost" },
  ]);
  await login(page, `casa-${run}@test.donkeytap.local`, await newInviteCode());
  await expect(page).toHaveURL(/\/app\/benvenuto/);
  await page.getByTestId("welcome-name").fill(`Casa ${run}`);
  await page.getByTestId("welcome-contract").check();
  await page.getByTestId("welcome-form").locator("button[type=submit]").click();

  await expect(page).toHaveURL(/\/app\/nuova/);
  await page.getByTestId("template-rental").check();
  await page.getByTestId("page-name").fill(`Casa ${run}`);
  await page.getByTestId("page-slug").fill(slug);
  await page.getByTestId("new-page-form").locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/app\/p\/[0-9a-f-]{36}$/);
  profileUrl = new URL(page.url()).pathname;
  const visible = (id: string) => page.getByTestId(id).filter({ visible: true });

  // C1: le sei schede della guida ci sono già, nascoste.
  await page.goto(`${profileUrl}/icone`);
  const rows = visible("tile-row");
  await expect(rows).toHaveCount(6);
  await expect(page.locator("[data-testid=tile-row][data-visible=false]").filter({ visible: true })).toHaveCount(6);
  const arrival = rows.filter({ hasText: "Arrivo" });
  const arrivalId = ((await arrival.getByTestId("tile-edit").getAttribute("href")) ?? "").split("/").pop()!;

  // Il codice d'esempio si sostituisce con quello vero; poi la scheda si mostra.
  await page.goto(`${profileUrl}/scheda/${arrivalId}`);
  await page.locator("[data-testid=editor-block][data-type=code]").filter({ visible: true }).getByRole("link").first().click();
  const form = () => visible("block-form");
  await form().locator("input[name=k1_value]").fill(CODE);
  await noHorizontalScroll(page);
  await form().locator("button[type=submit]").click();
  await expect(page).toHaveURL(new RegExp(`/scheda/${arrivalId}$`));
  // «Vedi la scheda» funziona anche finché l'icona è nascosta, con l'avviso.
  await visible("panel-preview").click();
  await expect(visible("preview-hidden")).toBeVisible();
  await expect(visible("code-value").first()).toHaveText(CODE);
  await page.goto(`${profileUrl}/icone`);
  await visible("tile-row").filter({ hasText: "Arrivo" }).getByTestId("tile-toggle").click();
  await expect(page.locator("[data-testid=tile-row][data-visible=true]").filter({ visible: true })).toHaveCount(1);

  // Wi-Fi: nasce da solo il QR Wi-Fi.
  await page.goto(`${profileUrl}/icone/nuova/wifi`);
  await visible("tile-label").fill("Wi-Fi");
  await visible("tile-ssid").fill(`Casa_${run}`);
  await visible("tile-password").fill(PASSWORD);
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(page).toHaveURL(/\/icone$/);

  // C4: PIN della casa.
  await page.goto(`${profileUrl}/pin`);
  await expect(visible("pin-status")).toHaveAttribute("data-active", "false");
  await visible("pin-field").fill("12");
  await visible("pin-form").locator("button[type=submit]").click();
  // Il telefono non lo invia: servono da 4 a 6 cifre.
  expect(await visible("pin-field").evaluate((el) => (el as HTMLInputElement).validity.valid)).toBe(false);
  await expect(visible("pin-status")).toHaveAttribute("data-active", "false");
  await visible("pin-field").fill("4821");
  await visible("pin-form").locator("button[type=submit]").click();
  await expect(visible("pin-status")).toHaveAttribute("data-active", "true");
  await noHorizontalScroll(page);

  await page.goto(profileUrl);
  await page.getByTestId("hub-publish").click();
  await expect(page.getByTestId("hub-status")).toHaveAttribute("data-status", "published");

  // C2: QR Wi-Fi nella pagina dei QR, con il suo cartoncino.
  await page.goto(`${profileUrl}/qr`);
  const wifiQr = visible("qr-wifi");
  await expect(wifiQr).toHaveCount(1);
  await expect(wifiQr.getByTestId("qr-wifi-hint")).toBeVisible();
  await expect(wifiQr.getByTestId("qr-toggle")).toHaveCount(0);
  const code = (await wifiQr.getAttribute("data-code"))!;
  const card = await page.request.get((await wifiQr.getByTestId("qr-file-a6.pdf").getAttribute("href"))!);
  expect(card.status()).toBe(200);
  expect(card.headers()["content-disposition"]).toContain("-wifi-");
  await noHorizontalScroll(page);

  // L'ospite inquadra il QR Wi-Fi: si apre il pannello Wi-Fi della casa giusta.
  await page.goto(`/q/${code}?lang=it`);
  await expect(page).toHaveURL(new RegExp(`/p/${slug}/i/[0-9a-f-]{36}`));
  await expect(visible("wifi-ssid")).toHaveText(`Casa_${run}`);
  await expect(visible("wifi-password").locator("[data-locked]")).toBeVisible();
  expect(await page.content()).not.toContain(PASSWORD);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await noHorizontalScroll(page);

  await visible("pin-input").fill("1111");
  await visible("pin-submit").click();
  await expect(visible("pin-message")).toContainText("PIN sbagliato");
  await visible("pin-input").fill("4821");
  await visible("pin-submit").click();
  await expect(visible("wifi-password")).toHaveText(PASSWORD);
  await expect(visible("wifi-copy")).toBeVisible();
  await expect(visible("pin-gate")).toHaveCount(0);

  // Il telefono ricorda il PIN: la scheda Arrivo mostra subito il codice.
  await page.goto(`/p/${slug}/i/${arrivalId}?lang=ru`);
  await expect(visible("code-value")).toHaveText(CODE);
  await expect(visible("code-copy")).toBeVisible();
  await noHorizontalScroll(page);

  // La lingua scelta sulla pagina pubblica (russo) non cambia quella dell'editor;
  // la matita di una scheda apre i suoi blocchi.
  await page.goto(`${profileUrl}/icone`);
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toHaveText("Icone");
  await expect(visible("tile-row").filter({ hasText: "Arrivo" }).getByTestId("tile-edit")).toHaveAttribute("href", new RegExp(`/scheda/${arrivalId}$`));

  // Con l'icona Wi-Fi spenta il QR Wi-Fi apre la pagina della casa, mai «non trovata».
  await visible("tile-row").filter({ hasText: "Wi-Fi" }).getByTestId("tile-toggle").click();
  await expect(visible("tile-row").filter({ hasText: "Wi-Fi" })).toHaveAttribute("data-visible", "false");
  await page.goto(`/q/${code}?lang=it`);
  await expect(page).toHaveURL(new RegExp(`/p/${slug}(\\?|$)`));
  await expect(visible("profile-name")).toBeVisible();
  await expect(page.getByRole("link", { name: "Arrivo" }).filter({ visible: true })).toBeVisible();

  // Il file contatto non contiene mai rete, password o codici.
  const vcard = await (await page.request.get(`/p/${slug}/contatto`)).text();
  expect(vcard).toContain("BEGIN:VCARD");
  for (const secret of [PASSWORD, CODE, `Casa_${run}`]) expect(vcard).not.toContain(secret);
});

test("T5: un secondo account non vede PIN, codici né QR Wi-Fi del primo", async ({ page }) => {
  test.setTimeout(60_000);
  test.skip(!profileUrl, "Serve la casa del test precedente");
  await login(page, `casa-altro-${run}@test.donkeytap.local`, await newInviteCode());
  await expect(page).toHaveURL(/\/app\/benvenuto/);
  const pin = await (await page.request.get(`${profileUrl}/pin`)).text();
  expect(pin).not.toContain("pin-status");
  const qr = await (await page.request.get(`${profileUrl}/qr`)).text();
  expect(qr).not.toContain("qr-wifi");
  // Senza PIN, la pagina pubblica non contiene i codici nemmeno per lui.
  const html = await (await page.request.get(`/p/${slug}`)).text();
  expect(html).not.toContain(PASSWORD);
  expect(html).not.toContain(CODE);
});
