import type { Metadata } from "next";
import { Suspense } from "react";

import { LegalDocument, LegalShell } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "DonkeyTap",
  robots: { index: false, follow: false },
};

/* Aviso legal (LSSI, fase 3): testo segnaposto in legal_documents, lo scriverà un professionista. */
export default function Page({ searchParams }: PageProps<"/aviso-legal">) {
  return (
    <LegalShell>
      <Suspense fallback={<div className="ed-page" />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </LegalShell>
  );
}

async function Body({
  searchParams,
}: Pick<PageProps<"/aviso-legal">, "searchParams">) {
  const query = await searchParams;
  return <LegalDocument documentKey="legal_notice" lang={query.lang} />;
}
