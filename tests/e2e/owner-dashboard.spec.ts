import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { totp } from "../totp";
import { admin, login, noHorizontalScroll } from "./editor-helpers";

// Panoramica del proprietario (docs/PIANO-PANORAMICA.md): numeri, clienti,
// abbonamento segnato a mano, fattura con PDF, pagata, costi e margine.
const run = randomUUID().slice(0, 8);

test("Panoramica: cliente, abbonamento, fattura in PDF, costi e margine", async ({ page }) => {
  test.setTimeout(150_000);
  const db = admin();
  const orgName = `E2E Cliente ${run}`;
  const { data: org, error: orgError } = await db.from("organizations").insert({ name: orgName }).select("id").single();
  if (orgError || !org) throw orgError ?? new Error("organizzazione non creata");
  const email = `admin-dash-${run}@test.donkeytap.local`;
  const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true });
  if (error || !data.user) throw error ?? new Error("utente non creato");
  await db.from("user_settings").update({ platform_role: "admin" }).eq("user_id", data.user.id);
  await page.context().addCookies([{ name: "dt_ui", value: "it", url: "http://localhost" }]);
  try {
    await login(page, email);
    await expect(page).toHaveURL(/\/app\/benvenuto$/);
    await page.goto("/app/admin");
    await page.getByTestId("mfa-start").click();
    const secret = (await page.getByTestId("mfa-secret").textContent())?.trim() ?? "";
    await page.getByTestId("mfa-code").fill(totp(secret));
    await page.getByTestId("mfa-form").locator("button[type=submit]").click();
    await expect(page).toHaveURL(/\/app\/admin$/);
    await expect(page.getByTestId("dash-organizations")).toBeVisible();
    await noHorizontalScroll(page);

    // I codici d'invito restano raggiungibili dal menù.
    await page.getByRole("link", { name: "Codici d'invito" }).click();
    await expect(page).toHaveURL(/\/app\/admin\/codici$/);

    // Dati dell'emittente.
    await page.goto("/app/admin/fatture");
    await page.getByTestId("issuer-name").fill("DonkeyLab E2E");
    await page.getByTestId("issuer-tax_id").fill("X0000000T");
    await page.getByTestId("issuer-invoice_series").fill("E2E");
    await page.getByTestId("issuer-default_tax_rate").fill("7");
    await page.getByTestId("issuer-form").locator("button[type=submit]").click();
    await expect(page.getByTestId("issuer-form").getByTestId("form-ok")).toBeVisible();
    await noHorizontalScroll(page);

    // Cliente: ricerca, abbonamento, nuova fattura.
    await page.goto(`/app/admin/clienti?q=${encodeURIComponent(orgName)}`);
    await page.getByTestId("customer-list").getByText(orgName).click();
    await expect(page.getByTestId("customer-name")).toHaveText(orgName);
    await page.getByTestId("sub-amount").fill("120");
    await page.getByTestId("subscription-form").locator("button[type=submit]").click();
    await expect(page.getByTestId("subscription-form").getByTestId("form-ok")).toBeVisible();

    await page.getByTestId("invoice-d0").fill("Piano Pro, 12 mesi");
    await page.getByTestId("invoice-p0").fill("120");
    await page.getByTestId("invoice-form").locator("button[type=submit]").click();
    await expect(page.getByTestId("invoice-form").getByTestId("form-ok")).toBeVisible();
    const item = page.getByTestId("invoice-list").locator("li").first();
    await expect(item).toContainText(/E2E-\d{4}-\d{4}/);
    await expect(item).toContainText("128,40");
    await noHorizontalScroll(page);

    const pdfHref = await item.getByTestId("invoice-pdf-it").getAttribute("href");
    const pdf = await page.request.get(pdfHref ?? "");
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");

    await item.locator("summary").click();
    await item.locator("[data-testid^=invoice-paid-] button[type=submit]").click();
    await expect(page.getByTestId("invoice-list").locator("li").first()).toContainText("Pagata il");

    // Statistiche del cliente aperte dall'admin, anche se non è membro.
    await page.getByTestId("customer-stats").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(orgName);

    // Costo e Panoramica.
    await page.goto("/app/admin/costi");
    await page.getByTestId("cost-new-name").fill(`Vercel ${run}`);
    await page.getByTestId("cost-new-amount").fill("20");
    await page.getByTestId("cost-form").locator("button[type=submit]").click();
    await expect(page.getByTestId("cost-list")).toContainText(`Vercel ${run}`);
    await noHorizontalScroll(page);

    await page.goto("/app/admin?periodo=month");
    await expect(page.getByTestId("dash-currency-EUR")).toBeVisible();
    await expect(page.getByTestId("dash-paying")).not.toHaveText("0");
    await noHorizontalScroll(page);
  } finally {
    await db.from("costs").delete().like("name", `Vercel ${run}`);
    await db.from("organizations").delete().eq("id", org.id);
    await db.auth.admin.deleteUser(data.user.id);
  }
});
