import type { Metadata } from "next";
import { Suspense } from "react";

import { EditorShell } from "@/components/editor/shell";
import { editorTranslator, textIn } from "@/lib/editor/context";
import { createPublicClient } from "@/lib/supabase/public-client";

export const metadata: Metadata = { title: "DonkeyTap", robots: { index: false, follow: false } };

/** Condizioni del servizio per i titolari (C3): testo segnaposto finché non lo scrive un professionista. */
export default function Page() {
  return (
    <EditorShell>
      <Suspense fallback={<div className="ed-page" />}>
        <Contract />
      </Suspense>
    </EditorShell>
  );
}

async function Contract() {
  const { t, locale } = await editorTranslator();
  const { data } = await createPublicClient()
    .from("legal_documents")
    .select("version, title, body")
    .eq("key", "owner_contract")
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return <div className="ed-page" />;
  return (
    <article className="ed-page" lang={data.body[locale] ? locale : "es"}>
      <h1 className="text-2xl font-bold">{textIn(data.title, locale)}</h1>
      <p className="text-sm text-muted">{t("editor.contract.version", { version: data.version })}</p>
      <div className="ed-card whitespace-pre-line" data-testid="contract-body">
        {textIn(data.body, locale)}
      </div>
    </article>
  );
}
