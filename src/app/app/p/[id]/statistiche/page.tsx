import Link from "next/link";
import { Suspense } from "react";

import { StatsView } from "@/components/editor/stats-view";
import { editorTranslator, requireProfile, textIn } from "@/lib/editor/context";
import { parseStats, pickPeriod } from "@/lib/stats";

import { LoadingBlock } from "../../../loading-block";

/* Statistiche di una pagina (T6, R5): solo per chi lavora sulla pagina. */

export default function Page({ params, searchParams }: PageProps<"/app/p/[id]/statistiche">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <ProfileStats params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProfileStats({ params, searchParams }: Pick<PageProps<"/app/p/[id]/statistiche">, "params" | "searchParams">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const days = pickPeriod(query.giorni);
  const [{ supabase, profile }, { t, locale }] = await Promise.all([requireProfile(id, `/app/p/${id}/statistiche`), editorTranslator()]);
  const { data, error } = await supabase.rpc("get_profile_stats", { p_profile: profile.id, p_days: days });
  if (error) throw new Error(`Statistiche non disponibili: ${error.message}`);
  const lang = profile.defaultLanguage;

  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, lang)}
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{t("editor.stats.title")}</h1>
        <p className="ed-hint">{t("editor.stats.intro")}</p>
      </header>
      <StatsView stats={parseStats(data)} t={t} locale={locale} lang={lang} basePath={`/app/p/${profile.id}/statistiche`} />
    </div>
  );
}
