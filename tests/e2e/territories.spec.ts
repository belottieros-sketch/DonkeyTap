import { randomBytes, randomUUID } from "node:crypto";

import { expect, test } from "@playwright/test";

import { totp } from "../totp";
import { admin, login, noHorizontalScroll } from "./editor-helpers";

// Agenti territoriali (docs/PIANO-TERRITORI.md): l'admin assegna la provincia a
// un agente, la fattura pagata genera la provvigione, l'agente la vede.
const run = randomUUID().slice(0, 8);
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

test("Territori: agente di provincia, fattura pagata, provvigione nell'area dell'agente", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const db = admin();
  const make = async (label: string) => {
    const { data, error } = await db.auth.admin.createUser({ email: `${label}-${run}@test.donkeytap.local`, email_confirm: true });
    if (error || !data.user) throw error ?? new Error("utente non creato");
    return data.user;
  };
  const adminUser = await make("terr-admin");
  const agentUser = await make("terr-agent");
  await db.from("user_settings").update({ platform_role: "admin" }).eq("user_id", adminUser.id);
  const code = Array.from(randomBytes(8), (b) => ALPHABET[b % 32]).join("");
  const { data: partnerRow } = await db.from("partners").insert({ user_id: agentUser.id, kind: "agent", code }).select("id").single();
  const { data: tf } = await db.from("territories").select("id").eq("code", "ES-TF").single();
  const orgName = `E2E Zona ${run}`;
  const { data: org } = await db.from("organizations").insert({ name: orgName }).select("id").single();
  // L'agente ha anche portato il cliente: la sua parte la decide l'admin (provvigioni libere).
  await db.from("referrals").insert({ organization_id: org!.id, partner_id: partnerRow!.id, partner_kind: "agent", source: "link" });
  await db.from("profiles").insert({
    organization_id: org!.id, profile_type: "rental", slug: `e2e-zona-${run}`, name: { es: "Casa Zona" }, status: "published", territory_id: tf!.id,
  });
  // Nessun altro agente su Tenerife da giri precedenti.
  await db.from("territory_agents").delete().eq("territory_id", tf!.id);
  await page.context().addCookies([{ name: "dt_ui", value: "it", url: "http://localhost" }]);
  try {
    await login(page, adminUser.email!);
    await expect(page).toHaveURL(/\/app\/benvenuto$/);
    await page.goto("/app/admin/territori?paese=ES");
    await page.getByTestId("mfa-start").click();
    const secret = (await page.getByTestId("mfa-secret").textContent())?.trim() ?? "";
    await page.getByTestId("mfa-code").fill(totp(secret));
    await page.getByTestId("mfa-form").locator("button[type=submit]").click();
    await expect(page).toHaveURL(/\/app\/admin\/territori/);

    const zone = page.getByTestId("zone-ES-TF");
    await zone.locator("summary").click();
    const form = page.getByTestId("zone-form-ES-TF");
    await form.locator("select[name=partner]").selectOption({ label: `${agentUser.email} · ${code}` });
    await form.locator("input[name=percent]").fill("5");
    await form.locator("button[type=submit]").click();
    await expect(form.getByTestId("form-ok")).toBeVisible();
    await expect(page.getByTestId("zone-ES-TF").locator("summary")).toContainText("5 %");
    await noHorizontalScroll(page);

    // Accordo con l'agente: 15 % sui clienti che porta, invece del 10 % proposto.
    await page.goto("/app/admin/partner");
    const agree = page.getByTestId(`partner-percent-${code}`);
    await agree.locator("summary").click();
    await agree.locator("input[name=percent]").fill("15");
    await agree.locator("button[type=submit]").click();
    await expect(agree.getByTestId("form-ok")).toBeVisible();
    await noHorizontalScroll(page);

    // Emittente, fattura e pagamento.
    await page.goto("/app/admin/fatture");
    await page.getByTestId("issuer-name").fill("DonkeyLab E2E");
    await page.getByTestId("issuer-tax_id").fill("X0000000T");
    await page.getByTestId("issuer-invoice_series").fill("E2E");
    await page.getByTestId("issuer-form").locator("button[type=submit]").click();
    await expect(page.getByTestId("issuer-form").getByTestId("form-ok")).toBeVisible();
    await page.goto(`/app/admin/clienti/${org!.id}`);
    await expect(page.getByTestId("customer-pages")).toContainText("Santa Cruz de Tenerife");
    await expect(page.getByTestId("customer-referral")).toContainText("15 %");
    await page.getByTestId("invoice-d0").fill("Pro, un anno");
    await page.getByTestId("invoice-p0").fill("100");
    await page.getByTestId("invoice-form").locator("button[type=submit]").click();
    await expect(page.getByTestId("invoice-form").getByTestId("form-ok")).toBeVisible();
    const item = page.getByTestId("invoice-list").locator("li").first();
    await item.locator("summary").click();
    await item.locator("[data-testid^=invoice-paid-] button[type=submit]").click();
    await expect(page.getByTestId("invoice-list").locator("li").first()).toContainText("Pagata il");

    await page.goto("/app/admin/provvigioni");
    const total = page.getByTestId("commission-totals").locator("li").filter({ hasText: agentUser.email! });
    await expect(total).toContainText("20,00"); // 15 % cliente portato + 5 % zona
    await noHorizontalScroll(page);

    // L'agente vede zona, cliente e provvigione.
    const agentContext = await browser.newContext({ viewport: page.viewportSize() ?? undefined });
    await agentContext.addCookies([{ name: "dt_ui", value: "it", url: "http://localhost" }]);
    const agent = await agentContext.newPage();
    await login(agent, agentUser.email!);
    await expect(agent).not.toHaveURL(/\/accedi/);
    await agent.goto("/app/partner");
    await expect(agent.getByTestId("partner-zones")).toContainText("Santa Cruz de Tenerife");
    await expect(agent.getByTestId("partner-zones")).toContainText(orgName);
    await expect(agent.getByTestId("partner-commissions")).toContainText("15,00");
    await expect(agent.getByTestId("partner-commissions")).toContainText("5,00");
    await noHorizontalScroll(agent);
    await agentContext.close();
  } finally {
    await db.from("territory_agents").delete().eq("territory_id", tf!.id);
    await db.from("organizations").delete().eq("id", org!.id);
    await db.auth.admin.deleteUser(adminUser.id);
    await db.auth.admin.deleteUser(agentUser.id);
  }
});
