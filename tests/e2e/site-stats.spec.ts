import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { sitePath } from "../../src/lib/site/routes";
import { totp } from "../totp";
import { admin, login, noHorizontalScroll } from "./editor-helpers";
import { skipLicencePopup } from "./site-helpers";

// Fase 5 del sito (docs/PIANO-SITO.md): visite e risultati senza cookie,
// modulo «Scrivici», Admin → Sito e Admin → Messaggi.
const campaign = `e2e${randomUUID().slice(0, 8)}`;

test.describe("Statistiche del sito e modulo di contatto", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    await admin().from("contact_attempts").delete().gte("created_at", "2000-01-01");
  });

  test.afterAll(async () => {
    const db = admin();
    await db.from("contact_messages").delete().eq("campaign", campaign);
    await db.from("site_visits").delete().eq("campaign", campaign);
    await db.from("site_conversions").delete().eq("campaign", campaign);
  });

  test.beforeEach(async ({ page }) => {
    await skipLicencePopup(page);
  });

  test("la visita si conta con provenienza e campagna, senza cookie nuovi; la provenienza resta navigando", async ({ page }) => {
    await page.goto(`${sitePath("it", "prices")}?utm_source=instagram&utm_campaign=${campaign}`);
    await expect(page.locator("#site-title")).toBeVisible();
    await expect
      .poll(async () => (await admin().from("site_visits").select("page, source, count").eq("campaign", campaign)).data)
      .toEqual([{ page: "prices", source: "instagram", count: 1 }]);
    // Navigando nel sito (senza ricaricare) la provenienza resta Instagram.
    await page.locator("footer").getByRole("link", { name: "Contatti", exact: true }).click();
    await expect(page).toHaveURL(/\/it\/contatti/);
    await expect
      .poll(async () => (await admin().from("site_visits").select("page").eq("campaign", campaign).eq("page", "contact")).data?.length)
      .toBe(1);
    const cookies = (await page.context().cookies()).map((c) => c.name);
    expect(cookies.filter((name) => !["dt_lang", "dt_ui"].includes(name))).toEqual([]);
  });

  test("modulo Scrivici a 360 px: errori accanto ai campi, poi messaggio inviato con la provenienza", async ({ page }) => {
    await page.goto(`${sitePath("it", "contact")}?utm_source=whatsapp&utm_campaign=${campaign}`);
    await noHorizontalScroll(page);
    const form = page.getByTestId("contact-form");
    await page.getByTestId("contact-submit").click();
    await expect(page.getByTestId("contact-name-error")).toBeVisible();
    await expect(page.getByTestId("contact-privacy-error")).toBeVisible();

    await form.locator("input[name=name]").fill("E2E Contatto");
    await form.locator("input[name=email]").fill("contatto@example.com");
    await form.locator("select[name=topic]").selectOption("partner");
    await form.locator("textarea[name=message]").fill("Vorrei diventare agente a Adeje.");
    await page.getByTestId("contact-privacy").check();
    await expect(form.locator("input[name=turnstile]")).not.toHaveValue("", { timeout: 20_000 });
    await page.getByTestId("contact-submit").click();
    await expect(page.getByTestId("contact-done")).toBeVisible();

    const { data } = await admin().from("contact_messages").select("name, topic, came_from, status").eq("campaign", campaign).single();
    expect(data).toEqual({ name: "E2E Contatto", topic: "partner", came_from: "whatsapp", status: "new" });
  });

  test("admin: Messaggi (segna letto e chiudi) e Sito con la campagna", async ({ page }) => {
    test.setTimeout(90_000);
    const email = `admin-sito-${randomUUID().slice(0, 8)}@test.donkeytap.local`;
    const { data, error } = await admin().auth.admin.createUser({ email, email_confirm: true });
    if (error || !data.user) throw error ?? new Error("utente non creato");
    await admin().from("user_settings").update({ platform_role: "admin" }).eq("user_id", data.user.id);
    await page.context().addCookies([{ name: "dt_ui", value: "it", url: "http://localhost" }]);
    try {
      await login(page, email);
      await expect(page).toHaveURL(/\/app\/benvenuto$/);
      await page.goto("/app/admin/messaggi");
      await page.getByTestId("mfa-start").click();
      const secret = (await page.getByTestId("mfa-secret").textContent())?.trim() ?? "";
      await page.getByTestId("mfa-code").fill(totp(secret));
      await page.getByTestId("mfa-form").locator("button[type=submit]").click();
      await expect(page).toHaveURL(/\/app\/admin\/messaggi$/);

      const card = page.getByTestId("admin-message").filter({ hasText: "E2E Contatto" });
      await expect(card).toHaveAttribute("data-status", "new");
      await expect(card).toContainText("WhatsApp");
      await card.getByTestId("admin-message-read").locator("button[type=submit]").click();
      await expect(card).toHaveAttribute("data-status", "read");
      await card.getByTestId("admin-message-close").locator("button[type=submit]").click();
      await expect(card).toHaveAttribute("data-status", "closed");
      await noHorizontalScroll(page);

      await page.goto("/app/admin/sito?giorni=7");
      const row = page.getByTestId("site-campaigns").locator("tr").filter({ hasText: campaign });
      await expect(row.locator("td")).toHaveText(["3", "0", "0", "0", "1"]);
      await expect(page.getByTestId("site-sources")).toContainText("Instagram");
      await noHorizontalScroll(page);
    } finally {
      await admin().auth.admin.deleteUser(data.user.id);
    }
  });
});

test("il campo del nome porta la provenienza fino a /crea", async ({ page }) => {
  await skipLicencePopup(page);
  await page.goto(`${sitePath("it", "home")}?utm_source=tiktok&utm_campaign=${campaign}`);
  const input = page.getByTestId("hero-name-input");
  const free = `prova-${Date.now().toString(36)}`;
  await input.fill(free);
  await expect(page.getByTestId("hero-name-status")).toHaveAttribute("data-status", "ok");
  await page.getByTestId("hero-name-submit").click();
  await expect(page).toHaveURL(new RegExp(`/crea\\?nome=${free}&src=tiktok&cmp=${campaign}$`));
  await expect(page.locator("[data-testid=open-form] input[name=src]")).toHaveValue("tiktok");
  await admin().from("site_visits").delete().eq("campaign", campaign);
});
