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
