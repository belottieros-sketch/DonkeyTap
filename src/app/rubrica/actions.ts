"use server";

import { redirect } from "next/navigation";

import { isSlug } from "@/lib/guest";
import { createSessionClient } from "@/lib/supabase/server-client";

/*
 * Azioni della rubrica (T5.5, U1) con il client di sessione: i permessi li
 * fanno le funzioni del database (solo la rubrica di chi chiama).
 */

export async function saveToBook(form: FormData) {
  const slug = String(form.get("slug") ?? "");
  if (!isSlug(slug)) redirect("/rubrica");
  const supabase = await createSessionClient();
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) redirect(`/entra?next=${encodeURIComponent(`/rubrica?salva=${slug}`)}`);
  const { data } = await supabase.rpc("save_profile", { p_slug: slug });
  const status = (data as { status?: string } | null)?.status;
  redirect(status === "ok" ? `/rubrica?salvato=${slug}` : `/rubrica?errore=${status === "full" ? "full" : "missing"}`);
}

export async function removeFromBook(form: FormData) {
  const slug = String(form.get("slug") ?? "");
  if (!isSlug(slug)) redirect("/rubrica");
  const supabase = await createSessionClient();
  await supabase.rpc("unsave_profile", { p_slug: slug });
  redirect("/rubrica");
}
