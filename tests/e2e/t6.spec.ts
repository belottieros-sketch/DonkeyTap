import { expect, test, type Page } from "@playwright/test";

import { totp } from "../totp";
import { admin, login, noHorizontalScroll, otpFor } from "./editor-helpers";

// T6: bozza regalo preparata da un agente, riscattata dal titolare con il
// codice, attribuzione registrata (criterio di chiusura); statistiche (R5);
// admin solo con il doppio fattore; segnalazione di una pagina.

test.describe.configure({ mode: "serial" });

const run = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
const agentEmail = `agente-${run}@test.donkeytap.local`;
const ownerEmail = `riscatto-${run}@test.donkeytap.local`;
const adminEmail = `admin-${run}@test.donkeytap.local`;
const slug = `regalo-${run}`;
const giftName = `Bar Regalo ${run}`;
const PARTNER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
let giftCode = "";
let profilePath = "";

async function italian(page: Page) {
  await page.context().addCookies([
    { name: "dt_lang", value: "it", url: "http://localhost" },
    { name: "dt_ui", value: "it", url: "http://localhost" },
  ]);
}

async function createUser(email: string) {
  const { data, error } = await admin().auth.admin.createUser({ email, email_confirm: true });
  if (error || !data.user) throw error ?? new Error("utente non creato");
  return data.user.id;
}

test("T6: l'agente prepara una bozza regalo e il titolare la riscatta", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const agentId = await createUser(agentEmail);
  const code = Array.from({ length: 8 }, () => PARTNER_ALPHABET[Math.floor(Math.random() * 32)]).join("");
  const { data: partner, error } = await admin().from("partners").insert({ user_id: agentId, kind: "agent", code }).select("id").single();
  if (error) throw error;

  // L'agente senza pagine proprie arriva nella sua area.
  await italian(page);
  await login(page, agentEmail);
  await expect(page).toHaveURL(/\/app\/partner$/);
  await expect(page.getByTestId("partner-code")).toHaveText(code);
  await expect(page.getByTestId("partner-link")).toContainText(`/crea?ref=${code}`);
  await noHorizontalScroll(page);

  await page.getByTestId("gift-name").fill(giftName);
  await page.getByTestId("gift-form").locator("button[type=submit]").click();
  giftCode = (await page.getByTestId("gift-code").textContent())?.trim() ?? "";
  expect(giftCode).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  // Prepara la pagina: resta privata e senza Pubblica.
  await page.goto("/app");
  await expect(page.getByTestId("gift-badge")).toBeVisible();
  await page.goto("/app/nuova");
  await page.getByTestId("template-restaurant").check();
  await page.getByTestId("page-name").fill(`Bar ${run}`);
  await page.getByTestId("page-slug").fill(slug);
  await page.getByTestId("new-page-form").locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/app\/p\/[0-9a-f-]{36}$/);
  profilePath = new URL(page.url()).pathname;
  await expect(page.getByTestId("hub-gift")).toBeVisible();
  await expect(page.getByTestId("hub-publish")).toHaveCount(0);

  // Il titolare: anteprima, registrazione con il codice regalo, contratto.
  const ownerContext = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const owner = await ownerContext.newPage();
  await italian(owner);
  // Link copiato da un messaggio: punto finale e minuscole portano all'indirizzo pulito.
  await owner.goto(`/riscatta/${giftCode.toLowerCase()}.`);
  await expect(owner).toHaveURL(new RegExp(`/riscatta/${giftCode}$`));
  await expect(owner.getByTestId("redeem-intro")).toContainText(giftName);
  await expect(owner.getByTestId("redeem-pages")).toContainText(`Bar ${run}`);
  await noHorizontalScroll(owner);
  await owner.getByTestId("redeem-sign-in").click();
  await expect(owner.getByTestId("invite-input")).toHaveValue(giftCode);
  await owner.getByTestId("email-input").fill(ownerEmail);
  await owner.getByTestId("email-form").locator("button[type=submit]").click();
  await expect(owner.getByTestId("code-form")).toBeVisible();
  await owner.getByTestId("code-input").fill(await otpFor(ownerEmail));
  await owner.getByTestId("code-form").locator("button[type=submit]").click();
  await expect(owner).toHaveURL(new RegExp(`/riscatta/${giftCode}$`));
  await owner.getByTestId("redeem-contract").check();
  await owner.getByTestId("redeem-form").locator("button[type=submit]").click();
  await expect(owner).toHaveURL(/\/app$/);
  await expect(owner.getByTestId("page-link").filter({ hasText: `Bar ${run}` })).toBeVisible();
  await expect(owner.getByTestId("gift-badge")).toHaveCount(0);
  await owner.goto(profilePath);
  await expect(owner.getByTestId("hub-publish")).toBeVisible();
  await ownerContext.close();

  // L'agente non vede più la pagina, ma ha il cliente; il codice non vale più.
  await page.goto("/app/partner");
  await expect(page.getByTestId("partner-clients")).toContainText(giftName);
  await expect(page.getByTestId("gift-item")).toHaveAttribute("data-status", "redeemed");
  await page.goto(`/riscatta/${giftCode}`);
  await expect(page.getByTestId("redeem-problem")).toHaveAttribute("data-status", "redeemed");

  // Attribuzione registrata.
  const { data: referral } = await admin()
    .from("referrals")
    .select("partner_id, source, organizations!inner(name)")
    .eq("organizations.name", giftName)
    .single();
  expect(referral).toMatchObject({ partner_id: partner.id, source: "gift" });
});

test("R5: statistiche della pagina con periodo e numeri", async ({ page }) => {
  test.skip(!profilePath, "Serve la pagina del test precedente");
  const profileId = profilePath.split("/").pop()!;
  const today = new Date().toISOString().slice(0, 10);
  const { error } = await admin().from("events").insert([
    { profile_id: profileId, kind: "scan", day: today, count: 7 },
    { profile_id: profileId, kind: "call", day: today, count: 2 },
  ]);
  if (error) throw error;
  await italian(page);
  await login(page, ownerEmail);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto(profilePath);
  await page.getByTestId("hub-stats").click();
  await expect(page).toHaveURL(/\/statistiche$/);
  await expect(page.getByTestId("stat-scan")).toHaveText("7");
  await expect(page.getByTestId("stat-call")).toHaveText("2");
  await expect(page.getByTestId("stats-chart")).toBeVisible();
  await page.getByTestId("stats-days-7").click();
  await expect(page).toHaveURL(/giorni=7/);
  await expect(page.getByTestId("stats-days-7")).toHaveAttribute("aria-current", "page");
  await noHorizontalScroll(page);
});

test("T6: segnalazione dal pannello Salva e admin solo con il doppio fattore", async ({ page }) => {
  test.setTimeout(120_000);
  // Il limite è di 3 segnalazioni al giorno per rete: più giri dei test nello stesso giorno lo esaurirebbero.
  await admin().from("abuse_reports").delete().like("note", "Prova %");
  await italian(page);
  await page.goto("/trattoria-del-molo");
  await page.getByTestId("action-save").click();
  await page.getByTestId("report-link").click();
  await expect(page).toHaveURL(/\/trattoria-del-molo\/segnala/);
  await page.getByTestId("report-wrong_info").check();
  await page.getByTestId("report-note").fill(`Prova ${run}`);
  await page.getByTestId("report-form").locator("button[type=submit]").click();
  await expect(page.getByTestId("form-ok")).toBeVisible();

  const adminId = await createUser(adminEmail);
  await admin().from("user_settings").update({ platform_role: "admin" }).eq("user_id", adminId);
  await login(page, adminEmail);
  await expect(page).toHaveURL(/\/app\/benvenuto$/);
  await page.goto("/app/admin/segnalazioni");
  await expect(page).toHaveURL(/\/app\/admin\/sicurezza/);
  await page.getByTestId("mfa-start").click();
  const secret = (await page.getByTestId("mfa-secret").textContent())?.trim() ?? "";
  await page.getByTestId("mfa-code").fill(totp(secret));
  await page.getByTestId("mfa-form").locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/app\/admin\/segnalazioni$/);
  const report = page.getByTestId("admin-reports").locator("li", { hasText: `Prova ${run}` });
  await expect(report).toBeVisible();
  await noHorizontalScroll(page);
  await report.locator("button[type=submit]").click();
  await expect(page.getByTestId("admin-reports").locator("li", { hasText: `Prova ${run}` })).toHaveCount(0);

  // Pagine: verifica, registrata nel registro.
  await page.goto(`/app/admin/pagine?q=${slug}`);
  const row = page.locator(`[data-slug="${slug}"]`);
  await row.getByTestId("admin-profile-form").locator("input[name=verified]").check();
  await row.getByTestId("admin-profile-form").locator("button[type=submit]").click();
  await expect(row.getByTestId("form-ok")).toBeVisible();
  await page.goto("/app/admin/registro");
  await expect(page.getByTestId("admin-log")).toContainText("profile.update");
});
