import { Suspense } from "react";

import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";

import { createInviteCode } from "../../actions";
import { LoadingBlock } from "../../loading-block";
import { AdminNav } from "../admin-nav";
import { CodeForm } from "../code-form";

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Admin />
    </Suspense>
  );
}

async function Admin() {
  const { supabase } = await requireAdmin("/app/admin/codici");
  const { t, locale } = await editorTranslator();
  const { data: codes } = await supabase
    .from("invite_codes")
    .select("code, note, max_uses, used_count, expires_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin/codici" />
      <section className="ed-card">
        <CodeForm
          action={createInviteCode}
          labels={{
            note: t("editor.adminPage.note"),
            uses: t("editor.adminPage.uses"),
            days: t("editor.adminPage.days"),
            create: t("editor.adminPage.create"),
            pending: t("editor.saving"),
            newCode: t("editor.adminPage.newCode"),
          }}
        />
      </section>
      <section className="ed-card">
        <h2 className="font-semibold">{t("editor.adminPage.list")}</h2>
        {codes && codes.length > 0 ? (
          <ul className="divide-y divide-line">
            {codes.map((c) => (
              <li key={c.code} className="flex flex-col py-2 text-sm">
                <span className="font-mono text-base tracking-wider">{c.code}</span>
                {c.note ? <span>{c.note}</span> : null}
                <span className="text-xs text-muted">
                  {t("editor.adminPage.used", { used: c.used_count, max: c.max_uses })} ·{" "}
                  {c.expires_at
                    ? t("editor.org.expires", { date: new Date(c.expires_at).toLocaleDateString(locale) })
                    : t("editor.adminPage.never")}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">{t("editor.adminPage.empty")}</p>
        )}
      </section>
    </div>
  );
}
