import { Suspense } from "react";

import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";

import { LoadingBlock } from "../../loading-block";
import { AdminNav } from "../admin-nav";

/* Admin (T6): ultime azioni dell'admin (registro, nessun dato dei visitatori). */

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <AdminLog />
    </Suspense>
  );
}

async function AdminLog() {
  const { supabase } = await requireAdmin("/app/admin/registro");
  const [{ t, locale }, { data }] = await Promise.all([
    editorTranslator(),
    supabase.from("audit_log").select("id, action, target_type, target_id, details, created_at").order("created_at", { ascending: false }).limit(200),
  ]);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" });

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adminPage.title")}</h1>
      <AdminNav t={t} current="/app/admin/registro" />
      {!data?.length ? <p className="text-muted">{t("editor.adm.log.empty")}</p> : null}
      <ul className="ed-card divide-y divide-line" data-testid="admin-log">
        {(data ?? []).map((row) => (
          <li key={row.id} className="flex flex-col py-2 text-sm">
            <span className="font-mono">{row.action}</span>
            <span className="text-muted break-all">
              {date.format(new Date(row.created_at))} · {row.target_type} {row.target_id ?? ""}
            </span>
            {row.details && Object.keys(row.details as object).length ? (
              <code className="text-xs break-all text-muted">{JSON.stringify(row.details)}</code>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
