"use server";

import { redirect } from "next/navigation";

import { createSessionClient } from "@/lib/supabase/server-client";

/** Cancella l'account dell'ospite (privacy) dopo la conferma esplicita. */
export async function deleteAccount(form: FormData) {
  if (form.get("confirm") !== "1") redirect("/account?errore=confirm");
  const supabase = await createSessionClient();
  const { data } = await supabase.rpc("delete_my_account");
  const status = (data as { status?: string } | null)?.status;
  if (status === "has_organizations") redirect("/account?errore=org");
  if (status !== "ok") redirect("/account?errore=generic");
  await supabase.auth.signOut();
  redirect("/entra?cancellato=1");
}
