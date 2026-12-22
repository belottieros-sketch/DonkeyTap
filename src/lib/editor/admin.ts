import { notFound, redirect } from "next/navigation";

import { requireUser } from "@/lib/editor/context";

/**
 * Area admin (T6): solo chi ha platform_role = admin e una sessione a due
 * fattori (aal2). Senza il secondo fattore si passa da /app/admin/sicurezza.
 * Il database ricontrolla tutto (is_platform_admin).
 */
export async function requireAdmin(next: string) {
  const ctx = await requireUser(next);
  const { data } = await ctx.supabase.rpc("admin_status");
  const status = (data ?? {}) as { admin?: boolean; aal?: string };
  if (!status.admin) notFound();
  if (status.aal !== "aal2") redirect(`/app/admin/sicurezza?next=${encodeURIComponent(next)}`);
  return ctx;
}

/** Ritorno dopo il secondo fattore: solo pagine dell'admin. */
export function adminNext(value: unknown): string {
  const next = typeof value === "string" ? value : "";
  return /^\/app\/admin(\/[a-z-]*)?$/.test(next) && next !== "/app/admin/sicurezza" ? next : "/app/admin";
}
