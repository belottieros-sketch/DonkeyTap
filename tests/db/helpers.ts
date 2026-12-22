import { randomUUID } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { inject } from "vitest";

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

/** Client con la chiave segreta: solo per preparare i dati di prova. */
export function adminClient(): SupabaseClient {
  const { url, secretKey } = inject("supabase");
  return createClient(url, secretKey, noSession);
}

/** Visitatore senza account (ruolo anon). */
export function anonClient(): SupabaseClient {
  const { url, publishableKey } = inject("supabase");
  return createClient(url, publishableKey, noSession);
}

export type TestUser = { id: string; email: string; client: SupabaseClient };

/** Crea un utente nuovo con email casuale e restituisce un client già autenticato. */
export async function createTestUser(label: string): Promise<TestUser> {
  const { url, publishableKey } = inject("supabase");
  const email = `${label}-${randomUUID()}@test.donkeytap.local`;
  const password = `pw-${randomUUID()}`;

  const { data, error } = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) throw error ?? new Error("Utente di prova non creato");

  const client = createClient(url, publishableKey, noSession);
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;

  return { id: data.user.id, email, client };
}

export async function deleteTestUser(user: TestUser | undefined) {
  if (user) await adminClient().auth.admin.deleteUser(user.id);
}

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Codice d'invito nuovo, creato con la chiave segreta (come farebbe l'admin). */
export async function createInviteCode(maxUses = 1, expiresAt: string | null = null): Promise<string> {
  const pick = () => Array.from({ length: 4 }, () => INVITE_ALPHABET[Math.floor(Math.random() * 32)]).join("");
  const code = `${pick()}-${pick()}-${pick()}`;
  const { error } = await adminClient().from("invite_codes").insert({ code, max_uses: maxUses, expires_at: expiresAt });
  if (error) throw error;
  return code;
}

/** Versione in vigore del contratto dei titolari (C3). */
export async function contractVersion(): Promise<number> {
  const { data, error } = await anonClient().rpc("current_legal_version", { p_key: "owner_contract" });
  if (error) throw error;
  return data as number;
}

/** Organizzazione nuova con `user` titolare, passando da invito e contratto (T2). */
export async function createOrganization(user: TestUser, name: string): Promise<string> {
  const { data, error } = await user.client.rpc("start_organization", {
    p_invite: await createInviteCode(),
    p_name: name,
    p_contract_version: await contractVersion(),
  });
  if (error || !data) throw error ?? new Error("Organizzazione non creata");
  return data as string;
}

import { totp } from "../totp";

export { totp };

/** Rende `user` admin della piattaforma; con `secondFactor` la sessione passa al doppio fattore (T6). */
export async function promoteToAdmin(user: TestUser, secondFactor = true) {
  const { error } = await adminClient().from("user_settings").update({ platform_role: "admin" }).eq("user_id", user.id);
  if (error) throw error;
  if (!secondFactor) return;
  const enroll = await user.client.auth.mfa.enroll({ factorType: "totp" });
  if (enroll.error) throw enroll.error;
  const challenge = await user.client.auth.mfa.challenge({ factorId: enroll.data.id });
  if (challenge.error) throw challenge.error;
  const verify = await user.client.auth.mfa.verify({
    factorId: enroll.data.id,
    challengeId: challenge.data.id,
    code: totp(enroll.data.totp.secret),
  });
  if (verify.error) throw verify.error;
}
