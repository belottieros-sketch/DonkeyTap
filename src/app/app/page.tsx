import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ChevronRight, Plus } from "lucide-react";

import { editorTranslator, getMemberships, isPlatformAdmin, requireUser, textIn } from "@/lib/editor/context";

import { LoadingBlock } from "./loading-block";

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <MyPages />
    </Suspense>
  );
}

async function MyPages() {
  const { supabase, user } = await requireUser("/app");
  const [memberships, admin, { t }] = await Promise.all([
    getMemberships(supabase, user.id),
    isPlatformAdmin(supabase, user.id),
    editorTranslator(),
  ]);
  if (memberships.length === 0) {
    // Un partner senza pagine proprie (T6) va alla sua area, non al benvenuto.
    const { data: partner } = await supabase.rpc("my_partner");
    redirect(partner ? "/app/partner" : "/app/benvenuto");
  }

  const orgIds = memberships.map((m) => m.organizationId);
  const [{ data: profiles }, { data: gifts }] = await Promise.all([
    supabase.from("profiles").select("id, organization_id, slug, status, name, default_language").in("organization_id", orgIds).order("created_at"),
    // Bozze regalo non ancora riscattate (le vede chi le ha preparate).
    supabase.from("gift_drafts").select("organization_id").in("organization_id", orgIds).is("redeemed_at", null),
  ]);
  const pendingGifts = new Set((gifts ?? []).map((g) => g.organization_id));

  const status = { draft: t("editor.statusDraft"), published: t("editor.statusPublished"), suspended: t("editor.statusSuspended") };

  return (
    <div className="ed-page">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("editor.myPages")}</h1>
        <Link href="/app/nuova" className="ed-button" data-testid="new-page">
          <Plus aria-hidden="true" className="size-4" />
          {t("editor.newPage")}
        </Link>
      </div>
      {memberships.map((m) => {
        const own = (profiles ?? []).filter((p) => p.organization_id === m.organizationId);
        return (
          <section key={m.organizationId} className="ed-card" aria-label={m.organization.name}>
            <h2 className="flex flex-wrap items-center gap-2 font-semibold">
              {m.organization.name}
              {pendingGifts.has(m.organizationId) ? (
                <span className="ed-badge" data-testid="gift-badge">
                  {t("editor.gift.badge")}
                </span>
              ) : (
                <span className="ed-badge">{m.role === "owner" ? t("editor.roleOwner") : t("editor.roleEditor")}</span>
              )}
            </h2>
            {own.length === 0 ? (
              <p className="text-muted">{t("editor.noPages")}</p>
            ) : (
              <ul className="divide-y divide-line">
                {own.map((p) => (
                  <li key={p.id}>
                    <Link href={`/app/p/${p.id}`} className="ed-link" data-testid="page-link">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{textIn(p.name, p.default_language)}</span>
                        <span className="block truncate text-sm text-muted">/p/{p.slug}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="ed-badge" data-status={p.status}>
                          {status[p.status as keyof typeof status]}
                        </span>
                        <ChevronRight aria-hidden="true" className="size-4 text-muted" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {own.length > 1 ? (
              <Link href={`/app/statistiche/${m.organizationId}`} className="ed-link text-sm font-semibold" data-testid="org-stats">
                {t("editor.stats.orgLink")}
                <ChevronRight aria-hidden="true" className="size-4 text-muted" />
              </Link>
            ) : null}
          </section>
        );
      })}
      {admin ? (
        <Link href="/app/admin" className="ed-button" data-variant="soft" data-testid="admin-link">
          {t("editor.adminButton")}
        </Link>
      ) : null}
    </div>
  );
}
