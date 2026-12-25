import { Suspense } from "react";

import { LegalDocument } from "@/components/legal-page";
import { SiteShell } from "@/components/site/shell";
import { getTranslator } from "@/lib/i18n/translator";
import type { SiteLang } from "@/lib/site/routes";

/**
 * Note legali (LSSI, fasi 3–4): testo segnaposto in legal_documents
 * (legal_notice) nella lingua della pagina; lo scriverà un professionista.
 */
export async function LegalPage({ lang }: { lang: SiteLang }) {
  const t = await getTranslator(lang);
  return (
    <SiteShell lang={lang} page="legal" t={t}>
      <section className="site-band site-legal">
        <div className="site-wrap site-narrow">
          <Suspense fallback={<div className="ed-page site-legal-wait" />}>
            <LegalDocument documentKey="legal_notice" lang={lang} />
          </Suspense>
        </div>
      </section>
    </SiteShell>
  );
}
