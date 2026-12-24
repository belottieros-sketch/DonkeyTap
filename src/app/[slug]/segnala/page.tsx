import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Flag } from "lucide-react";

import { ActionForm } from "@/components/editor/action-form";
import { GuestShell } from "@/components/guest/shell";
import { guestTranslator } from "@/lib/guest";

import { sendReport } from "./actions";
import { screenPath } from "@/lib/paths";

export const metadata: Metadata = { title: "DonkeyTap", robots: { index: false, follow: false } };

const REASONS = ["impersonation", "wrong_info", "offensive", "scam", "other"] as const;

/* Segnala questa pagina (T6): arriva all'admin, non al titolare. */
export default function Page({ params, searchParams }: PageProps<"/[slug]/segnala">) {
  return (
    <GuestShell>
      <Suspense fallback={<div className="ed-page" />}>
        <Report params={params} searchParams={searchParams} />
      </Suspense>
    </GuestShell>
  );
}

async function Report({ params, searchParams }: Pick<PageProps<"/[slug]/segnala">, "params" | "searchParams">) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const { t } = await guestTranslator(query.lang);
  return (
    <div className="ed-page">
      <Link href={screenPath(slug)} className="text-sm font-semibold text-muted">
        ← /{slug}
      </Link>
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <Flag aria-hidden="true" className="size-6" />
        {t("report.title")}
      </h1>
      <p className="ed-hint">{t("report.intro")}</p>
      <div className="ed-card">
        <ActionForm action={sendReport.bind(null, slug)} submitLabel={t("report.send")} pendingLabel={t("editor.saving")} testId="report-form">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-semibold">{t("report.reason")}</legend>
            {REASONS.map((reason, index) => (
              <label key={reason} className="ed-check">
                <input type="radio" name="reason" value={reason} required defaultChecked={index === 0} data-testid={`report-${reason}`} />
                {t(`report.reasons.${reason}`)}
              </label>
            ))}
          </fieldset>
          <label className="ed-field">
            {t("report.note")}
            <textarea className="ed-input min-h-24" name="note" maxLength={1000} data-testid="report-note" />
          </label>
        </ActionForm>
      </div>
    </div>
  );
}
