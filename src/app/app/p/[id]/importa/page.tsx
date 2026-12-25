import Link from "next/link";
import { Suspense } from "react";

import { editorTranslator, requireProfile, textIn } from "@/lib/editor/context";
import { linktreeUrl } from "@/lib/editor/linktree";

import { LoadingBlock } from "../../../loading-block";
import { ImportFlow } from "./import-flow";

/** Importa da Linktree (T7, L12). */
export default function Page({ params, searchParams }: PageProps<"/app/p/[id]/importa">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Import params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Import({ params, searchParams }: Pick<PageProps<"/app/p/[id]/importa">, "params" | "searchParams">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  // Dalla registrazione (?da=linktr.ee/…): la pagina Linktree si legge subito.
  const initialUrl = typeof query.da === "string" ? linktreeUrl(query.da) : null;
  const [{ profile }, { t }] = await Promise.all([requireProfile(id, `/app/p/${id}/importa`), editorTranslator()]);
  const k = (key: string) => t(`editor.import.${key}` as "editor.import.title");
  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}/icone`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, profile.defaultLanguage)}
      </Link>
      <h1 className="text-2xl font-bold">{k("title")}</h1>
      <p className="text-muted">{k("intro")}</p>
      <ImportFlow
        profileId={profile.id}
        initialUrl={initialUrl}
        labels={{
          url: k("url"),
          placeholder: k("placeholder"),
          read: k("read"),
          reading: k("reading"),
          found: k("found"),
          truncated: k("truncated"),
          folder: k("folder"),
          embed: k("embed"),
          adult: k("adult"),
          sensitive: k("sensitive"),
          note: k("note"),
          confirm: k("confirm"),
          adding: k("adding"),
        }}
      />
    </div>
  );
}
