import { expect, test, type Page } from "@playwright/test";

import { admin, noHorizontalScroll } from "./editor-helpers";

// T7 (L1–L5): la pagina d'esempio da creator usa le funzioni "da Linktree".
// Criterio di chiusura (decisione di Eros del 2026-12-25): una pagina
// d'esempio DonkeyTap usa tutte le funzioni nuove e funziona dal telefono.

const SLUG = "creator-esempio";
const ID = (n: number) => `00000000-0000-4000-8000-000000000${n}`;

async function open(page: Page, path = `/${SLUG}?lang=it`) {
  await page.goto(path);
  await expect(page.getByTestId(path.includes("/i/") ? "panel-back" : "profile-name")).toBeVisible();
}

test("L1, L2, L5: cartella, icone in evidenza e icona programmata nella griglia", async ({ page }) => {
  await open(page);
  const grid = page.getByTestId("tile-grid");
  // L2: il video grande occupa 2×2 posti; "Prenota una call" pulsa.
  await expect(grid.locator("li[data-size=large]")).toHaveCount(1);
  await expect(grid.locator("li[data-size=large]")).toContainText("Ultimo video");
  await expect(grid.locator(".dt-tile[data-highlight=pulse]")).toContainText("Prenota una call");
  // L5: "Saldi di Natale" parte nel 2099 e oggi non si vede.
  await expect(grid).not.toContainText("Saldi di Natale");
  // L1: le icone della cartella non sono nella griglia finché non la si apre.
  await expect(grid.getByRole("link", { name: /Pinterest/ })).toHaveCount(0);
  await noHorizontalScroll(page);

  await grid.getByRole("button", { name: /Social/ }).click();
  const sheet = page.getByTestId("folder-sheet");
  await expect(sheet.getByRole("dialog", { name: "Social" })).toBeVisible();
  await expect(sheet.locator("li")).toHaveCount(5);
  await expect(sheet.getByRole("link", { name: /Instagram/ })).toHaveAttribute("href", "https://example.com/instagram");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(grid.getByRole("button", { name: /Social/ })).toBeFocused();
});

test("L3: il video si carica solo aprendo l'icona, da YouTube senza cookie", async ({ page }) => {
  await open(page);
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.getByTestId("tile-grid").getByRole("link", { name: /Ultimo video/ }).click();
  const frame = page.getByTestId("embed-frame").locator("iframe");
  await expect(frame).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ");
  await expect(page.getByRole("link", { name: /Apri su YouTube/ })).toHaveAttribute("href", /youtube\.com\/watch/);
  await noHorizontalScroll(page);
});

test("L4: avviso prima di un'icona sensibile; Torna indietro riporta alla schermata", async ({ page }) => {
  await open(page, `/${SLUG}/i/${ID(305)}?lang=it`);
  await expect(page.getByTestId("content-warning")).toContainText("Contenuto sensibile");
  await expect(page.getByTestId("panel-open")).toHaveCount(0);
  await page.getByTestId("warning-no").click();
  await expect(page).toHaveURL(new RegExp(`/${SLUG}\\?lang=it$`));

  await open(page, `/${SLUG}/i/${ID(305)}?lang=it`);
  await page.getByTestId("warning-yes").click();
  await expect(page.getByTestId("panel-open")).toHaveAttribute("href", "https://example.com/backstage");
  // La risposta vale per la visita: tornando non si richiede.
  await page.reload();
  await expect(page.getByTestId("panel-open")).toBeVisible();
  await expect(page.getByTestId("content-warning")).toHaveCount(0);
});

test("L4: codice su una sola icona; l'indirizzo non è nella pagina finché il codice non è giusto", async ({ page }) => {
  await admin().from("pin_attempts").delete().eq("profile_id", ID(109));
  const html = await (await page.request.get(`/${SLUG}/i/${ID(304)}?lang=it`)).text();
  expect(html).not.toContain("example.com/riservato");

  await open(page, `/${SLUG}/i/${ID(304)}?lang=it`);
  await page.getByTestId("tile-code-input").fill("sbagliato");
  await page.getByTestId("tile-code-submit").click();
  await expect(page.getByTestId("tile-code-note")).toHaveText("Codice sbagliato. Riprova.");
  await page.getByTestId("tile-code-input").fill("ESEMPIO2027");
  await page.getByTestId("tile-code-submit").click();
  await expect(page.getByTestId("panel-open")).toHaveAttribute("href", "https://example.com/riservato");
  // Nella stessa visita il codice non si riscrive.
  await page.reload();
  await expect(page.getByTestId("panel-open")).toBeVisible();
});
