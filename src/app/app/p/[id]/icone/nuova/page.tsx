import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";

import { TileIcon } from "@/components/phone-screen/tile-icon";
import { editorTranslator, requireProfile, textIn } from "@/lib/editor/context";
import { DEFAULT_ICON, TILE_KINDS } from "@/lib/editor/tiles";

import { LoadingBlock } from "../../../../loading-block";

export default function Page({ params, searchParams }: PageProps<"/app/p/[id]/icone/nuova">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <ChooseKind params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ChooseKind({ params, searchParams }: Pick<PageProps<"/app/p/[id]/icone/nuova">, "params" | "searchParams">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  // Dalla pagina di una cartella (L1): l'icona nuova la si mette già dentro.
  const folder = typeof query.cartella === "string" && /^[0-9a-f-]{36}$/.test(query.cartella) ? query.cartella : null;
  const [{ profile }, { t }] = await Promise.all([requireProfile(id, `/app/p/${id}/icone`), editorTranslator()]);
  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}/icone`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, profile.defaultLanguage)}
      </Link>
      <h1 className="text-2xl font-bold">{t("editor.tiles.chooseKind")}</h1>
      <ul className="ed-card divide-y divide-line">
        {TILE_KINDS.filter((kind) => !folder || kind !== "folder").map((kind) => (
          <li key={kind}>
            <Link href={`/app/p/${profile.id}/icone/nuova/${kind}${folder ? `?cartella=${folder}` : ""}`} className="ed-link" data-testid={`kind-${kind}`}>
              <span className="flex min-w-0 items-center gap-3">
                <TileIcon name={kind === "service" ? "star" : DEFAULT_ICON[kind]} className="size-5 shrink-0" />
                <span className="min-w-0">
                  <span className="block font-medium">{t(`editor.tiles.kind.${kind}`)}</span>
                  <span className="block text-sm text-muted">{t(`editor.tiles.kindHint.${kind}`)}</span>
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
