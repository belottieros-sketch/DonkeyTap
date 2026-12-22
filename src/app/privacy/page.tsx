import type { Metadata } from "next";
import { Suspense } from "react";

import { LegalDocument, LegalShell } from "@/components/legal-page";

export const metadata: Metadata = { title: "DonkeyTap", robots: { index: false, follow: false } };

/* Testo legale segnaposto (T6): lo scriverà un professionista. */
export default function Page({ searchParams }: PageProps<"/privacy">) {
  return (
    <LegalShell>
      <Suspense fallback={<div className="ed-page" />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </LegalShell>
  );
}

async function Body({ searchParams }: Pick<PageProps<"/privacy">, "searchParams">) {
  const query = await searchParams;
  return <LegalDocument documentKey="privacy_policy" lang={query.lang} />;
}
