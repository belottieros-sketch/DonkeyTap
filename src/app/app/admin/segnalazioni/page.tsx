import Link from "next/link";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator, textIn } from "@/lib/editor/context";

import { LoadingBlock } from "../../loading-block";
import { adminCloseReport } from "../admin-actions";
import { AdminNav } from "../admin-nav";
import { screenPath } from "@/lib/paths";

/* Admin (T6): segnalazioni dei visitatori ancora aperte. */

const REASONS = ["impersonation", "wrong_info", "offensive", "scam", "other"] as const;

type Report = {
  id: number;
  slug: string;
  name: Record<string, string>;
  default_language: string;
  reason: string;
  note: string | null;
  created_at: string;
};

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <AdminReports />
    </Suspense>
  );
}

async function AdminReports() {
  const { supabase } = await requireAdmin("/app/admin/segnalazioni");
  const [{ t, locale }, { data }] = await Promise.all([editorTranslator(), supabase.rpc("admin_list_reports", { p_status: "open" })]);
  const reports = (data ?? []) as Report[];
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin/segnalazioni" />
      {reports.length === 0 ? <p className="text-muted">{t("editor.adm.reports.empty")}</p> : null}
      <ul className="flex flex-col gap-3" data-testid="admin-reports">
        {reports.map((r) => (
          <li key={r.id} className="ed-card">
            <p className="font-semibold break-words">{textIn(r.name, r.default_language)}</p>
            <p className="text-sm text-muted">
              <Link href={screenPath(r.slug)} target="_blank" className="underline">
                /{r.slug}
              </Link>{" "}
              · {date.format(new Date(r.created_at))}
            </p>
            <p className="ed-badge self-start">{t(`report.reasons.${REASONS.find((k) => k === r.reason) ?? "other"}`)}</p>
            {r.note ? <p className="whitespace-pre-line break-words">{r.note}</p> : null}
            <ActionForm
              action={adminCloseReport.bind(null, r.id)}
              submitLabel={t("editor.adm.reports.close")}
              pendingLabel={t("editor.saving")}
              variant="soft"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
