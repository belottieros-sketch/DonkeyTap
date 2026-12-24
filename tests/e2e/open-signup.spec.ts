import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { totp } from "../totp";
import { admin, login, noHorizontalScroll, otpFor } from "./editor-helpers";

import { skipLicencePopup } from "./site-helpers";

test.beforeEach(async ({ page }) => skipLicencePopup(page));

// Registrazione libera (docs/PIANO-REGISTRAZIONE.md): dalla home al nome,
// email con Turnstile (chiavi di prova di Cloudflare), codice, contratto e
// editor con la pagina già creata; una sola pagina.
test.describe("Registrazione libera", () => {
  test.describe.configure({ mode: "serial" });
  let openSlug = "";

  test.beforeAll(async () => {
    // In locale e in CI tutte le prove arrivano dalla stessa rete.
    await admin().from("open_signups").delete().gte("id", 0);
  });

  test("dal nome alla pagina nell'editor, poi il limite di una pagina", async ({ page }) => {
    test.setTimeout(90_000);
    const run = randomUUID().slice(0, 8);
    const email = `libera-${run}@test.donkeytap.local`;
    const name = `Prova Libera ${run}`;

    await page.goto("/");
    await page.getByTestId("site-nav-start").click();
    await expect(page).toHaveURL(/\/crea$/);

    await page.goto("/crea?lang=it");
    await expect(page.getByTestId("open-form")).toBeVisible();
    await page.getByTestId("open-template-person").check();

    // Indirizzi già presi o riservati.
    await page.getByTestId("open-slug").fill("trattoria-del-molo");
    await expect(page.getByTestId("open-slug-status")).toHaveText("Indirizzo già preso: prova una variante");
    await page.getByTestId("open-slug").fill("admin");
    await expect(page.getByTestId("open-slug-status")).toHaveAttribute("data-status", "taken");

    openSlug = `prova-libera-${run}`;
    await page.getByTestId("open-slug").fill(openSlug);
    await page.getByTestId("open-name").fill(name);
    await expect(page.getByTestId("open-slug-status")).toHaveText("Indirizzo libero");
    await noHorizontalScroll(page);
    await page.getByTestId("open-form").locator("button[type=submit]").click();

    await expect(page).toHaveURL(/\/crea\/email$/);
    await expect(page.getByTestId("open-summary")).toContainText(name);
    await page.getByTestId("email-input").fill(email);
    // Il gettone di prova di Cloudflare arriva da solo.
    await expect(page.getByTestId("email-form").locator("input[name=turnstile]")).not.toHaveValue("", { timeout: 20_000 });
    await page.getByTestId("email-form").locator("button[type=submit]").click();
    await expect(page.getByTestId("code-form")).toBeVisible();
    await page.getByTestId("code-input").fill(await otpFor(email));
    await page.getByTestId("code-form").locator("button[type=submit]").click();

    await expect(page).toHaveURL(/\/app\/benvenuto$/);
    await expect(page.getByTestId("welcome-open")).toContainText(name);
    await expect(page.getByTestId("welcome-name")).toHaveValue(name);
    await page.getByTestId("welcome-contract").check();
    // Anche il contratto ha il controllo di Cloudflare (chi era già entrato salta l'email).
    await expect(page.getByTestId("welcome-form").locator("input[name=turnstile]")).not.toHaveValue("", { timeout: 20_000 });
    await page.getByTestId("welcome-form").locator("button[type=submit]").click();
    await expect(page).toHaveURL(/\/app\/p\/[0-9a-f-]{36}$/);

    const { data: prof } = await admin()
      .from("profiles")
      .select("slug, profile_type, organizations(signup_source, profile_limit)")
      .eq("slug", `prova-libera-${run}`)
      .single();
    expect(prof).toMatchObject({ profile_type: "person", organizations: { signup_source: "open", profile_limit: 1 } });

    // Seconda pagina: al posto del modulo, il messaggio del piano Pro (2026-12-24).
    await page.goto("/app/nuova");
    await expect(page.getByTestId("page-limit")).toContainText("piano Pro");
    await expect(page.getByTestId("new-page-form")).toHaveCount(0);
    await noHorizontalScroll(page);

    // Già entrato e con un'organizzazione: «Crea la tua pagina» porta a Nuova pagina, non a una seconda organizzazione.
    await page.goto("/crea?lang=it");
    await page.getByTestId("open-slug").fill(`altra-${run}`);
    await page.getByTestId("open-name").fill(`Altra ${run}`);
    await expect(page.getByTestId("open-slug-status")).toHaveText("Indirizzo libero");
    await page.getByTestId("open-form").locator("button[type=submit]").click();
    await expect(page).toHaveURL(/\/app\/nuova$/);
    await expect(page.getByTestId("page-limit")).toBeVisible();
  });

  test("admin: pagine da verificare e interruttore della registrazione", async ({ page, browser }) => {
    test.setTimeout(90_000);
    const email = `admin-libera-${randomUUID().slice(0, 8)}@test.donkeytap.local`;
    const { data, error } = await admin().auth.admin.createUser({ email, email_confirm: true });
    if (error || !data.user) throw error ?? new Error("utente non creato");
    await admin().from("user_settings").update({ platform_role: "admin" }).eq("user_id", data.user.id);
    await page.context().addCookies([{ name: "dt_ui", value: "it", url: "http://localhost" }]);
    await login(page, email);
    await expect(page).toHaveURL(/\/app\/benvenuto$/);
    await page.goto("/app/admin/pagine?verifica=1");
    await page.getByTestId("mfa-start").click();
    const secret = (await page.getByTestId("mfa-secret").textContent())?.trim() ?? "";
    await page.getByTestId("mfa-code").fill(totp(secret));
    await page.getByTestId("mfa-form").locator("button[type=submit]").click();
    await expect(page).toHaveURL(/\/app\/admin\/pagine$/);
    await page.getByTestId("admin-to-verify").click();
    await expect(page).toHaveURL(/\/app\/admin\/pagine\?verifica=1$/);
    const row = page.locator(`[data-slug="${openSlug}"]`);
    await expect(row.getByTestId("admin-open-badge")).toContainText("fuori da Google");
    await noHorizontalScroll(page);

    await page.goto("/app/admin/impostazioni");
    await page.getByTestId("setting-contact_email").fill("ciao@esempio");
    await page.getByTestId("settings-form").locator("button[type=submit]").click();
    await expect(page.getByTestId("form-error")).toBeVisible();
    await page.getByTestId("setting-contact_email").fill("ciao@esempio.test");
    await page.getByTestId("setting-open_signup").uncheck();
    await page.getByTestId("settings-form").locator("button[type=submit]").click();
    await expect(page.getByTestId("form-ok")).toBeVisible();
    try {
      const visitor = await browser.newPage();
      await visitor.goto("/crea?lang=it");
      await expect(visitor.getByTestId("create-note")).toBeVisible();
      await expect(visitor.getByTestId("open-form")).toHaveCount(0);
      await visitor.close();
    } finally {
      await page.getByTestId("setting-open_signup").check();
      await page.getByTestId("setting-contact_email").fill("");
      await page.getByTestId("settings-form").locator("button[type=submit]").click();
      await expect(page.getByTestId("form-ok")).toBeVisible();
    }
  });

  test("in russo senza scorrimento orizzontale", async ({ page }) => {
    await page.goto("/crea?lang=ru");
    await expect(page.getByTestId("open-form")).toBeVisible();
    await page.getByTestId("open-name").fill("Очень длинное название страницы для проверки");
    await noHorizontalScroll(page);
  });
});
