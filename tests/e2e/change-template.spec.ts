import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { admin, login, newInviteCode, noHorizontalScroll } from "./editor-helpers";

// Cambio del tipo di pagina (docs/PIANO-TIPO.md): Persona → Ristorante dal
// telefono, l'indirizzo resta e i suggerimenti diventano quelli del ristorante;
// il collaboratore non vede la voce.
test("il titolare cambia il modello, il collaboratore non può", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const run = randomUUID().slice(0, 8);
  const slug = `tipo-${run}`;
  const italian = [
    { name: "dt_lang", value: "it", url: "http://localhost" },
    { name: "dt_ui", value: "it", url: "http://localhost" },
  ];
  await page.context().addCookies(italian);
  await login(page, `tipo-${run}@test.donkeytap.local`, await newInviteCode());
  await expect(page).toHaveURL(/\/app\/benvenuto/);
  await page.getByTestId("welcome-name").fill(`Tipo ${run}`);
  await page.getByTestId("welcome-contract").check();
  await page.getByTestId("welcome-form").locator("button[type=submit]").click();

  await expect(page).toHaveURL(/\/app\/nuova/);
  await page.getByTestId("template-person").check();
  await page.getByTestId("page-name").fill(`Mario ${run}`);
  await page.getByTestId("page-slug").fill(slug);
  await page.getByTestId("new-page-form").locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/app\/p\/[0-9a-f-]{36}$/);
  const profileUrl = new URL(page.url()).pathname;
  const visible = (id: string) => page.getByTestId(id).filter({ visible: true });

  await page.goto(`${profileUrl}/icone`);
  await expect(visible("tile-suggestion").first()).toBeVisible();
  await expect(page.locator('[data-testid=tile-suggestion][href*="icon=map-pin"]').filter({ visible: true })).toHaveCount(0);

  await page.goto(profileUrl);
  await expect(visible("hub-kind")).toContainText("Cambia modello");
  await visible("hub-kind").click();
  await expect(page).toHaveURL(/\/tipo$/);
  await expect(page.getByTestId("kind-person")).toBeChecked();
  await noHorizontalScroll(page);
  await page.getByTestId("kind-restaurant").check();
  await page.getByTestId("kind-form").locator("button[type=submit]").click();
  await expect(page.getByTestId("form-ok")).toBeVisible();

  await page.getByTestId("kind-tiles").click();
  await expect(page.locator('[data-testid=tile-suggestion][href*="icon=map-pin"]').filter({ visible: true })).toHaveCount(1);
  const { data: prof } = await admin().from("profiles").select("id, organization_id, slug, profile_type").eq("slug", slug).single();
  expect(prof).toMatchObject({ slug, profile_type: "restaurant" });

  // Il collaboratore: nessuna voce «Tipo di pagina», e la pagina non si apre.
  const email = `tipo-collab-${run}@test.donkeytap.local`;
  const { data: user } = await admin().auth.admin.createUser({ email, email_confirm: true });
  await admin().from("organization_members").insert({ organization_id: prof!.organization_id, user_id: user.user!.id, role: "editor" });
  const context = await browser.newContext({ viewport: { width: 360, height: 780 } });
  await context.addCookies(italian);
  const collab = await context.newPage();
  await login(collab, email);
  await expect(collab).toHaveURL(/\/app$/);
  await collab.goto(profileUrl);
  await expect(collab.getByTestId("hub-tiles").filter({ visible: true })).toBeVisible();
  await expect(collab.getByTestId("hub-kind")).toHaveCount(0);
  // Lo streaming parte prima del controllo: niente 404 vero, ma nessun modulo.
  await collab.goto(`${profileUrl}/tipo`);
  await expect(collab.getByText(/non trovata|not found|could not be found/i).first()).toBeVisible();
  await expect(collab.getByTestId("kind-form")).toHaveCount(0);
  await context.close();
});
