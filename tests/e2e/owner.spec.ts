import { expect, test } from "@playwright/test";

import { admin, login, noHorizontalScroll } from "./editor-helpers";

// T6.1 «Modalità titolare»: sulla propria schermata pubblica il collaboratore
// collegato ha il tasto al centro della barra, con Per iniziare e le scorciatoie;
// un visitatore vede la barra di sempre.

const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
const email = `titolare-${run}@test.donkeytap.local`;
const SLUG = "casa-atlantico";

test("T6.1: tasto del titolare nella barra, solo per i membri", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const db = admin();
  const { data: profile } = await db.from("profiles").select("id, organization_id").eq("slug", SLUG).single();
  if (!profile) throw new Error("Esempio casa-atlantico assente");
  const { data: created, error } = await db.auth.admin.createUser({ email, email_confirm: true });
  if (error || !created.user) throw error ?? new Error("utente non creato");
  const userId = created.user.id;
  try {
    const member = await db.from("organization_members").insert({ organization_id: profile.organization_id, user_id: userId, role: "editor" });
    if (member.error) throw member.error;

    // Visitatore: nessun tasto in più.
    const visitor = await browser.newPage();
    await visitor.goto(`/p/${SLUG}?lang=it`);
    await expect(visitor.getByTestId("action-bar")).toBeVisible();
    await visitor.waitForTimeout(800);
    await expect(visitor.getByTestId("owner-button")).toHaveCount(0);
    await visitor.close();

    // Collaboratore collegato: tasto al centro, pannello con Per iniziare e scorciatoie.
    await login(page, email);
    await expect(page).toHaveURL(/\/app$/);
    await page.goto(`/p/${SLUG}?lang=it`);
    const button = page.getByTestId("owner-button");
    await expect(button).toBeVisible();
    await noHorizontalScroll(page);
    await button.click();
    const sheet = page.getByTestId("owner-sheet");
    await expect(sheet).toBeVisible();
    await expect(sheet.getByTestId("owner-week")).toContainText("7");
    const start = sheet.getByTestId("owner-start");
    if (await start.count()) {
      await start.locator("summary").click();
      await expect(sheet.getByTestId("owner-check-wifi")).toBeVisible();
    }
    await sheet.getByTestId("owner-stats").click();
    await expect(page).toHaveURL(new RegExp(`/app/p/${profile.id}/statistiche$`));

    // Rubrica: link «Le mie pagine».
    await page.goto("/rubrica");
    await expect(page.getByTestId("my-pages-link")).toBeVisible();
  } finally {
    await db.from("organization_members").delete().eq("user_id", userId);
    await db.auth.admin.deleteUser(userId);
  }
});
