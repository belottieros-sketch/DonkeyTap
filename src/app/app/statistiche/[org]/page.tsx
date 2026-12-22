import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";

import { StatsView } from "@/components/editor/stats-view";
import { editorTranslator, getMemberships, requireUser, textIn } from "@/lib/editor/context";
import { parseStats, pickPeriod } from "@/lib/stats";

import { LoadingBlock } from "../../loading-block";

/* Statistiche di tutte le sedi di un'organizzazione (T6, R5, G1). */

export default function Page({ params, searchParams }: PageProps<"/app/statistiche/[org]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <OrganizationStats params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function OrganizationStats({ params, searchParams }: Pick<PageProps<"/app/statistiche/[org]">, "params" | "searchParams">) {
  const [{ org }, query] = await Promise.all([params, searchParams]);
  const days = pickPeriod(query.giorni);
  const { supabase, user } = await requireUser(`/app/statistiche/${org}`);
  const [memberships, { t, locale }] = await Promise.all([getMemberships(supabase, user.id), editorTranslator()]);
  const membership = memberships.find((m) => m.organizationId === org);
  if (!membership) notFound();
  const { data, error } = await supabase.rpc("get_organization_stats", { p_org: org, p_days: days });
  if (error) throw new Error(`Statistiche non disponibili: ${error.message}`);
  const stats = parseStats(data);
  const nf = new Intl.NumberFormat(locale);

  return (
    <div className="ed-page">
      <Link href="/app" className="text-sm font-semibold text-muted">
        ← {t("editor.myPages")}
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold break-words">{membership.organization.name}</h1>
        <p className="ed-hint">{t("editor.stats.orgTitle")}</p>
      </header>
      <StatsView stats={stats} t={t} locale={locale} lang={locale} basePath={`/app/statistiche/${org}`} />
      <section className="ed-card" aria-labelledby="stats-pages-title">
        <h2 id="stats-pages-title" className="font-semibold">
          {t("editor.stats.pages")}
        </h2>
        <ul className="divide-y divide-line" data-testid="stats-pages">
          {stats.pages.map((page) => (
            <li key={page.id}>
              <Link href={`/app/p/${page.id}/statistiche?giorni=${stats.days}`} className="ed-link">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{textIn(page.name, page.defaultLanguage)}</span>
                  <span className="block text-sm text-muted tabular-nums">
                    {t("editor.stats.scan")}: {nf.format(page.scan)} · {t("editor.stats.taps")}: {nf.format(page.taps)}
                  </span>
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
