import { EditorShell } from "@/components/editor/shell";
import { textIn } from "@/lib/editor/context";
import { guestTranslator } from "@/lib/guest";
import { createPublicClient } from "@/lib/supabase/public-client";

/** Testo legale versionato (legal_documents) nella lingua del visitatore: oggi segnaposto (T6). */
export async function LegalDocument({ documentKey, lang }: { documentKey: string; lang?: string | string[] }) {
  const { t, locale } = await guestTranslator(lang);
  const { data } = await createPublicClient()
    .from("legal_documents")
    .select("version, title, body")
    .eq("key", documentKey)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return <div className="ed-page" />;
  return (
    <article className="ed-page" lang={data.body[locale] ? locale : "es"}>
      <h1 className="text-2xl font-bold">{textIn(data.title, locale)}</h1>
      <p className="text-sm text-muted">{t("editor.contract.version", { version: data.version })}</p>
      <div className="ed-card whitespace-pre-line" data-testid="legal-body">
        {textIn(data.body, locale)}
      </div>
    </article>
  );
}

export { EditorShell as LegalShell };
