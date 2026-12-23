import { randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { admin, noHorizontalScroll, otpFor } from "./editor-helpers";

// Registrazione libera (docs/PIANO-REGISTRAZIONE.md): dalla home al nome,
// email con Turnstile (chiavi di prova di Cloudflare), codice, contratto e
// editor con la pagina già creata; una sola pagina.
test.describe("Registrazione libera", () => {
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
    await page.getByTestId("home-start").click();
    await expect(page).toHaveURL(/\/crea$/);

    await page.goto("/crea?lang=it");
    await expect(page.getByTestId("open-form")).toBeVisible();
    await page.getByTestId("open-template-person").check();

    // Indirizzi già presi o riservati.
    await page.getByTestId("open-slug").fill("trattoria-del-molo");
    await expect(page.getByTestId("open-slug-status")).toHaveText("Indirizzo già preso: prova una variante");
    await page.getByTestId("open-slug").fill("admin");
    await expect(page.getByTestId("open-slug-status")).toHaveAttribute("data-status", "taken");

    await page.getByTestId("open-slug").fill(`prova-libera-${run}`);
    await page.getByTestId("open-name").fill(name);
    await expect(page.getByTestId("open-slug-status")).toHaveText("Indirizzo libero");
    await noHorizontalScroll(page);
    await page.getByTestId("open-form").locator("button[type=submit]").click();

    await expect(page).toHaveURL(/\/crea\/email$/);
    await expect(page.getByTestId("open-summary")).toContainText(name);
    await page.getByTestId("email-input").fill(email);
    // Il gettone di prova di Cloudflare arriva da solo.
    await expect(page.locator("input[name=turnstile]")).not.toHaveValue("", { timeout: 20_000 });
    await page.getByTestId("email-form").locator("button[type=submit]").click();
    await expect(page.getByTestId("code-form")).toBeVisible();
    await page.getByTestId("code-input").fill(await otpFor(email));
    await page.getByTestId("code-form").locator("button[type=submit]").click();

    await expect(page).toHaveURL(/\/app\/benvenuto$/);
    await expect(page.getByTestId("welcome-open")).toContainText(name);
    await expect(page.getByTestId("welcome-name")).toHaveValue(name);
    await page.getByTestId("welcome-contract").check();
    await page.getByTestId("welcome-form").locator("button[type=submit]").click();
    await expect(page).toHaveURL(/\/app\/p\/[0-9a-f-]{36}$/);

    const { data: prof } = await admin()
      .from("profiles")
      .select("slug, profile_type, organizations(signup_source, profile_limit)")
      .eq("slug", `prova-libera-${run}`)
      .single();
    expect(prof).toMatchObject({ profile_type: "person", organizations: { signup_source: "open", profile_limit: 1 } });

    // Seconda pagina: oltre il limite.
    await page.goto("/app/nuova");
    await page.getByTestId("page-name").fill(`Seconda ${run}`);
    await page.getByTestId("new-page-form").locator("button[type=submit]").click();
    await expect(page.getByTestId("form-error")).toContainText("numero di pagine");
  });

  test("in russo senza scorrimento orizzontale", async ({ page }) => {
    await page.goto("/crea?lang=ru");
    await expect(page.getByTestId("open-form")).toBeVisible();
    await page.getByTestId("open-name").fill("Очень длинное название страницы для проверки");
    await noHorizontalScroll(page);
  });
});
