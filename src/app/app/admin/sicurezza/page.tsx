import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";

import { adminNext } from "@/lib/editor/admin";
import { editorTranslator, requireUser } from "@/lib/editor/context";

import { LoadingBlock } from "../../loading-block";
import { enrollTotp, verifyTotp } from "./actions";
import { MfaForm } from "./mfa-form";

/* Secondo fattore obbligatorio per l'admin (T6). */

export default function Page({ searchParams }: PageProps<"/app/admin/sicurezza">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Security searchParams={searchParams} />
    </Suspense>
  );
}

async function Security({ searchParams }: Pick<PageProps<"/app/admin/sicurezza">, "searchParams">) {
  const query = await searchParams;
  const next = adminNext(query.next);
  const { supabase } = await requireUser("/app/admin/sicurezza");
  const [{ data: status }, { data: factors }, { t }] = await Promise.all([
    supabase.rpc("admin_status"),
    supabase.auth.mfa.listFactors(),
    editorTranslator(),
  ]);
  const s = (status ?? {}) as { admin?: boolean; aal?: string };
  if (!s.admin) notFound();
  if (s.aal === "aal2") redirect(next);
  const verified = factors?.totp?.[0]?.id ?? null;

  return (
    <div className="ed-page">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <ShieldCheck aria-hidden="true" className="size-6" />
        {t("editor.adm.security.title")}
      </h1>
      <p className="ed-hint">{t("editor.adm.security.intro")}</p>
      <div className="ed-card">
        <MfaForm
          enroll={enrollTotp}
          verify={verifyTotp}
          factorId={verified}
          next={next}
          labels={{
            start: t("editor.adm.security.start"),
            scan: t("editor.adm.security.scan"),
            enterCode: t("editor.adm.security.enterCode"),
            code: t("editor.adm.security.code"),
            verify: t("editor.adm.security.verify"),
            pending: t("editor.saving"),
          }}
        />
      </div>
    </div>
  );
}
