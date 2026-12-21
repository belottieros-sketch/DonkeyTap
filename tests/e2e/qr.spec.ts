import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

import { admin, login, newInviteCode, noHorizontalScroll } from "./editor-helpers";

// T3: QR permanente. Dal telefono (360 px) il titolare scarica i file del QR,
// cambia destinazione e il QR "già stampato" (stesso indirizzo /q/{codice})
// apre quella nuova. R5: la scansione e i tocchi si contano senza dati
// personali. Un secondo account non scarica i QR del primo.

test.skip(!!process.env.E2E_BASE_URL, "Solo con il Supabase locale");
test.describe.configure({ mode: "serial" });

const run = randomUUID().slice(0, 8);
const slug = `e2e-qr-${run}`;
let profileUrl = "";
let profileId = "";
let code = "";

test("T3: QR principale, download, cambio destinazione e campagna", async ({ page }) => {
  test.setTimeout(120_000);
  await page.context().addCookies([
    { name: "dt_lang", value: "it", url: "http://localhost" },
    { name: "dt_ui", value: "it", url: "http://localhost" },
  ]);
  await login(page, `qr-${run}@test.donkeytap.local`, await newInviteCode());
  await expect(page).toHaveURL(/\/app\/benvenuto/);
  await page.getByTestId("welcome-name").fill(`Bar ${run}`);
  await page.getByTestId("welcome-contract").check();
  await page.getByTestId("welcome-form").locator("button[type=submit]").click();

  await expect(page).toHaveURL(/\/app\/nuova/);
  await page.getByTestId("template-restaurant").check();
  await page.getByTestId("page-name").fill(`Bar ${run}`);
  await page.getByTestId("page-slug").fill(slug);
  await page.getByTestId("new-page-form").locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/app\/p\/[0-9a-f-]{36}$/);
  profileUrl = new URL(page.url()).pathname;
  profileId = profileUrl.split("/").pop()!;

  // Una scheda da usare come destinazione, poi si pubblica.
  await page.goto(`${profileUrl}/icone/nuova/panel`);
  await page.getByTestId("tile-label").filter({ visible: true }).fill("Orari");
  await page.getByTestId("tile-body").filter({ visible: true }).fill("Tutti i giorni 9–23");
  await page.getByRole("button", { name: "Salva" }).click();
  await expect(page).toHaveURL(/\/scheda\/[0-9a-f-]{36}$/); // T5: una scheda nuova porta ai blocchi
  await page.goto(profileUrl);
  await page.getByTestId("hub-publish").click();
  await expect(page.getByTestId("hub-status")).toHaveAttribute("data-status", "published");

  // Il QR principale c'è già, nato con la pagina.
  await page.getByTestId("hub-qr").click();
  await expect(page).toHaveURL(/\/qr$/);
  const primary = page.getByTestId("qr-primary");
  await expect(primary).toBeVisible();
  await expect(page.getByTestId("qr-proof")).toBeVisible(); // indirizzo di prova
  code = (await primary.getAttribute("data-code"))!;
  expect(code).toMatch(/^[a-hjkmnp-z2-9]{8}$/);
  await expect(primary.getByTestId("qr-address")).toContainText(`/q/${code}`);
  await noHorizontalScroll(page);

  // Download: PNG, SVG e cartoncini (SVG e PDF), con la scritta di prova.
  for (const [file, type] of [
    ["qr.png", "image/png"],
    ["qr.svg", "image/svg+xml"],
    ["a6.pdf", "application/pdf"],
    ["a6.svg", "image/svg+xml"],
    ["sticker.pdf", "application/pdf"],
    ["sticker.svg", "image/svg+xml"],
  ]) {
    const href = await primary.getByTestId(`qr-file-${file}`).getAttribute("href");
    const res = await page.request.get(href!);
    expect(res.status(), file).toBe(200);
    expect(res.headers()["content-type"]).toContain(type);
    expect(res.headers()["content-disposition"]).toContain("PROVA-");
    expect((await res.body()).length, file).toBeGreaterThan(1000);
    // Testi in tracciati: nessun <text>, nessun font da installare in tipografia.
    if (type === "image/svg+xml") expect(await res.text()).not.toContain("<text");
  }
  const pdf = await PDFDocument.load(await (await page.request.get(`${profileUrl}/qr/${await qrId(code)}/a6.pdf`)).body());
  expect(pdf.getTitle()).toMatch(new RegExp(`^Bar ${run} · .+/q/${code}$`));
  expect(Math.round((pdf.getPage(0).getSize().width * 25.4) / 72)).toBe(105);

  // Il QR apre la schermata e conta la scansione.
  const first = await page.request.get(`/q/${code}`, { maxRedirects: 0 });
  expect(first.status()).toBe(302);
  expect(new URL(first.headers().location).pathname).toBe(`/p/${slug}`);

  // Cambio destinazione: lo stesso indirizzo apre ora la scheda.
  await primary.getByTestId("qr-edit").click();
  await primary.getByTestId("qr-target").selectOption({ label: "La scheda «Orari»" });
  await primary.getByTestId("qr-edit-form").locator("button[type=submit]").click();
  await expect(page.getByTestId("qr-primary").getByTestId("qr-destination")).toHaveText("Orari");
  const second = await page.request.get(`/q/${code}`, { maxRedirects: 0 });
  expect(new URL(second.headers().location).pathname).toMatch(new RegExp(`^/p/${slug}/i/[0-9a-f-]{36}$`));
  const opened = await page.request.get(second.headers().location);
  expect(await opened.text()).toContain("Tutti i giorni 9–23");

  // Le due scansioni si vedono nell'editor (R5).
  await page.reload();
  await expect(page.getByTestId("qr-primary").getByTestId("qr-scans")).toContainText("2 scansioni");

  // QR per una campagna: si crea, si spegne e apre comunque la schermata.
  await page.getByTestId("qr-new-name").fill("Volantino estate");
  await page.getByTestId("qr-new-form").locator("button[type=submit]").click();
  const campaign = page.getByTestId("qr-campaign");
  await expect(campaign).toHaveCount(1);
  const campaignCode = (await campaign.getAttribute("data-code"))!;
  expect(campaignCode).not.toBe(code);
  await campaign.getByTestId("qr-edit").click();
  await campaign.getByTestId("qr-toggle").click();
  await expect(page.getByTestId("qr-campaign").locator(".ed-badge")).toBeVisible();
  const off = await page.request.get(`/q/${campaignCode}`, { maxRedirects: 0 });
  expect(new URL(off.headers().location).pathname).toBe(`/p/${slug}`);
  await noHorizontalScroll(page);
});

test("R5: i tocchi sulla schermata pubblica si contano", async ({ page }) => {
  test.skip(!profileId, "Serve la pagina del test precedente");
  await page.goto(`/p/${slug}`);
  const beacon = page.waitForRequest((req) => req.url().endsWith("/api/e") && req.method() === "POST");
  await page.getByRole("link", { name: "Orari" }).first().click();
  await beacon; // sendBeacon: il corpo non si legge da qui, si controlla il contatore
  await expect
    .poll(async () => {
      const { data } = await admin().from("events").select("count").eq("profile_id", profileId).eq("kind", "panel");
      return (data ?? []).reduce((sum, row) => sum + row.count, 0);
    })
    .toBeGreaterThan(0);
});

test("un secondo account non scarica né vede i QR del primo", async ({ page }) => {
  test.skip(!profileId, "Serve la pagina del test precedente");
  await login(page, `qr-altro-${run}@test.donkeytap.local`, await newInviteCode());
  await expect(page).toHaveURL(/\/app\/benvenuto/);
  const res = await page.request.get(`${profileUrl}/qr/${await qrId(code)}/qr.svg`);
  expect(res.status()).toBe(404);
  const list = await page.request.get(`${profileUrl}/qr`);
  expect(await list.text()).not.toContain(code);
});

async function qrId(value: string): Promise<string> {
  const { data, error } = await admin().from("qr_codes").select("id").eq("code", value).single();
  if (error) throw error;
  return data.id;
}
