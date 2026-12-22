import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { noHorizontalScroll, otpFor } from "./editor-helpers";

// T5.5 (U1, W1, W2): l'ospite si registra dal browser senza invito, salva una
// pagina nella rubrica, la ritrova anche senza connessione e può cancellare
// l'account. Un secondo ospite non vede la rubrica del primo.

test.skip(({ isMobile }) => !isMobile, "percorso del telefono");

const run = () => randomUUID().slice(0, 8);

async function guestSignIn(page: Page, email: string) {
  await expect(page).toHaveURL(/\/entra\?next=/);
  await page.getByTestId("email-input").fill(email);
  await expect(page.getByTestId("new-here")).toHaveCount(0);
  await page.getByTestId("email-form").locator("button[type=submit]").click();
  await expect(page.getByTestId("code-form")).toBeVisible();
  await page.getByTestId("code-input").fill(await otpFor(email));
  await page.getByTestId("code-form").locator("button[type=submit]").click();
}

test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: "dt_lang", value: "it", url: "http://localhost:3100" }]);
});

test("T5.5: l'ospite salva una pagina dalla schermata e la ritrova nella rubrica, anche senza rete", async ({ page, context }) => {
  const email = `ospite-${run()}@example.com`;

  // Dalla barra: Salva → Salva tutto in DonkeyTap → registrazione senza invito.
  await page.goto("/p/trattoria-del-molo?lang=it");
  await page.getByTestId("action-save").click();
  await page.getByTestId("save-sheet").getByTestId("save-app").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Entra in DonkeyTap");
  await expect(page.getByTestId("providers")).toHaveCount(0);
  await noHorizontalScroll(page);
  // La lingua si sceglie anche qui (il browser può dichiararne un'altra).
  await page.getByTestId("guest-language").selectOption("en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in to DonkeyTap");
  await page.getByTestId("guest-language").selectOption("it");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Entra in DonkeyTap");
  await guestSignIn(page, email);

  // Conferma e salvataggio.
  await expect(page).toHaveURL(/\/rubrica\?salva=trattoria-del-molo/);
  await expect(page.getByTestId("save-card")).toContainText("Trattoria");
  await page.getByTestId("save-confirm").click();
  await expect(page.getByTestId("saved-message")).toBeVisible();
  const entry = page.getByTestId("book-entry");
  await expect(entry).toHaveCount(1);
  await expect(entry).toHaveAttribute("data-slug", "trattoria-del-molo");
  await noHorizontalScroll(page);

  // Salvare di nuovo non duplica.
  await page.goto("/rubrica?salva=trattoria-del-molo");
  await expect(page.getByTestId("already-saved")).toBeVisible();
  await expect(page.getByTestId("book-entry")).toHaveCount(1);

  // L'editor resta chiuso: per creare pagine serve il codice d'invito.
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app\/benvenuto/);

  // Web app: manifest e icone.
  const manifest = (await (await page.request.get("/manifest.webmanifest")).json()) as {
    start_url: string;
    display: string;
    icons: { src: string }[];
  };
  expect(manifest.start_url).toBe("/rubrica");
  expect(manifest.display).toBe("standalone");
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).status()).toBe(200);

  // Senza rete: la rubrica e la pagina già vista si aprono; una mai vista mostra l'avviso.
  await page.goto("/rubrica");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await page.goto("/p/trattoria-del-molo");
  await expect(page.getByTestId("profile-name")).toBeVisible();
  // Senza rete: la rubrica e le pagine salvate restano leggibili anche se
  // l'ospite ci è arrivato navigando dentro l'app (niente ricarica, W1).
  await page.goto("/account");
  await page.evaluate(async () => {
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const key of await cache.keys()) if (/\/(rubrica|p\/)/.test(new URL(key.url).pathname)) await cache.delete(key);
    }
  });
  await page.getByTestId("book-link").click();
  await expect(page).toHaveURL(/\/rubrica$/);
  await expect.poll(() => page.evaluate(async () => Boolean(await caches.match("/p/trattoria-del-molo")))).toBe(true);
  await expect.poll(() => page.evaluate(async () => Boolean(await caches.match("/rubrica")))).toBe(true);
  // Anche le schede della pagina salvata (orari, menù…), non solo la schermata.
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const cache = await caches.open("dt-pages");
        return (await cache.keys()).some((key) => /\/p\/trattoria-del-molo\/i\//.test(key.url));
      }),
    )
    .toBe(true);
  await context.setOffline(true);
  await page.goto("/rubrica");
  await expect(page.getByTestId("book-entry")).toHaveCount(1);
  await page.goto("/p/trattoria-del-molo");
  await expect(page.getByTestId("profile-name")).toBeVisible();
  await page.locator('a[href*="/p/trattoria-del-molo/i/"]').first().click();
  await expect(page).toHaveURL(/\/p\/trattoria-del-molo\/i\//);
  await expect(page.locator("h1").first()).toBeVisible();
  await expect(page.getByTestId("offline")).toHaveCount(0);
  await page.goto("/p/casa-atlantico");
  await expect(page.getByTestId("offline")).toBeVisible();
  await context.setOffline(false);

  // Dati da scaricare.
  await page.goto("/account");
  await expect(page.getByTestId("account-email")).toContainText(email);
  const data = (await (await page.request.get("/account/dati")).json()) as { account: { email: string }; address_book: { page: string }[] };
  expect(data.account.email).toBe(email);
  expect(data.address_book.map((x) => x.page)).toEqual(["trattoria-del-molo"]);
  await noHorizontalScroll(page);

  // Togli dalla rubrica.
  await page.goto("/rubrica");
  await page.getByTestId("book-remove").click();
  await expect(page.getByTestId("book-empty")).toBeVisible();
});

test("T5.5: un secondo ospite non vede la rubrica del primo e può cancellare l'account", async ({ browser }) => {
  const first = `primo-${run()}@example.com`;
  const second = `secondo-${run()}@example.com`;

  const a = await browser.newContext({ ...test.info().project.use });
  const pageA = await a.newPage();
  await pageA.goto("/rubrica?salva=casa-atlantico");
  await guestSignIn(pageA, first);
  await pageA.getByTestId("save-confirm").click();
  await expect(pageA.getByTestId("book-entry")).toHaveCount(1);
  await a.close();

  // iPhone: nessun sito può avviare l'installazione; invito in una riga,
  // i passaggi solo se l'ospite li chiede (W2).
  const b = await browser.newContext({
    ...test.info().project.use,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  });
  const pageB = await b.newPage();
  await pageB.goto("/rubrica");
  await guestSignIn(pageB, second);
  await expect(pageB).toHaveURL(/\/rubrica$/);
  await expect(pageB.getByTestId("book-empty")).toBeVisible();
  await expect(pageB.getByTestId("book-entry")).toHaveCount(0);
  const prompt = pageB.getByTestId("install-prompt");
  await expect(prompt).toHaveAttribute("data-mode", "ios");
  await expect(pageB.getByTestId("ios-steps")).toHaveCount(0);
  await expect(pageB.getByTestId("ios-show")).toHaveAttribute("aria-expanded", "false");
  await pageB.getByTestId("ios-show").click();
  await expect(pageB.getByTestId("ios-steps").locator("li")).toHaveCount(3);
  await noHorizontalScroll(pageB);
  await pageB.getByTestId("install-later").click();
  await expect(prompt).toHaveCount(0);

  // Cancellazione con conferma esplicita.
  await pageB.goto("/account");
  await pageB.getByTestId("account-delete-confirm").check();
  await pageB.getByTestId("account-delete").click();
  await expect(pageB).toHaveURL(/\/entra\?cancellato=1/);
  await expect(pageB.getByTestId("account-deleted")).toBeVisible();
  await pageB.goto("/rubrica");
  await expect(pageB).toHaveURL(/\/entra\?next=/);
  await b.close();
});
