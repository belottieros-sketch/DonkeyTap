import { execFileSync } from "node:child_process";

import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";

// Modulo JavaScript condiviso con scripts/env-local.mjs.
import { readLocalSupabase } from "../../scripts/supabase-status.mjs";

// Aiuti comuni ai test dell'editor (T2): codici d'invito con la chiave segreta
// del Supabase locale, codice di accesso letto da Mailpit.

const MAILPIT = "http://127.0.0.1:54324";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
// PNG 1×1 rosso.
export const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==",
  "base64",
);

export function admin() {
  const status = readLocalSupabase(execFileSync) as Record<string, string>;
  return createClient(status.API_URL, status.SECRET_KEY, { auth: { persistSession: false } });
}

export async function newInviteCode() {
  const pick = () => Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * 32)]).join("");
  const code = `${pick()}-${pick()}-${pick()}`;
  const { error } = await admin().from("invite_codes").insert({ code, max_uses: 1, note: "e2e T2" });
  if (error) throw error;
  return code;
}

/** Codice di 6 cifre dall'ultima email arrivata a `email` (oggetto "DonkeyTap: 123456"). */
export async function otpFor(email: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const body = (await res.json()) as { messages?: { Subject: string }[] };
    const match = body.messages?.[0]?.Subject.match(/(\d{6})/);
    if (match) return match[1];
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Nessuna email per ${email}`);
}

export async function login(page: Page, email: string, invite?: string) {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/accedi\?next=/);
  await page.getByTestId("email-input").fill(email);
  if (invite) {
    await page.getByTestId("new-here").click();
    await page.getByTestId("invite-input").fill(invite);
  }
  await page.getByTestId("email-form").locator("button[type=submit]").click();
  await expect(page.getByTestId("code-form")).toBeVisible();
  // Il telefono può ricaricare la pagina mentre si legge l'email: il passo del codice resta.
  await page.reload();
  await expect(page.getByTestId("code-form")).toBeVisible();
  await page.getByTestId("code-input").fill(await otpFor(email));
  await page.getByTestId("code-form").locator("button[type=submit]").click();
}

export async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

