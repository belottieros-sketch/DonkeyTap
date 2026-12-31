import Link from "next/link";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { money } from "@/lib/billing";
import { commissionTotals, type CommissionRow } from "@/lib/commissions";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";

import { LoadingBlock } from "../../loading-block";
import { AdminNav } from "../admin-nav";
import { day } from "../dash-parts";
import { adminPayCommissions } from "../territory-actions";

/*
 * Provvigioni (docs/PIANO-TERRITORI.md): calcolate dal database quando una
 * fattura è segnata pagata; qui si vede quanto si deve a ogni agente e si
 * segnano pagate. CSV per il commercialista.
 */

const STATUSES = ["due", "paid", "void"] as const;

export default function Page({ searchParams }: PageProps<"/app/admin/provvigioni">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Commissions searchParams={searchParams} />
    </Suspense>
  );
}

async function Commissions({ searchParams }: Pick<PageProps<"/app/admin/provvigioni">, "searchParams">) {
  const query = await searchParams;
  const status = STATUSES.find((s) => s === query.stato) ?? "due";
  const { supabase } = await requireAdmin("/app/admin/provvigioni");
  const [{ t, locale }, allRes, listRes] = await Promise.all([
    editorTranslator(),
    supabase.rpc("admin_list_commissions", { p_status: "", p_partner: null }),
    supabase.rpc("admin_list_commissions", { p_status: status, p_partner: null }),
  ]);
  if (allRes.error) throw new Error(`Provvigioni non disponibili: ${allRes.error.message}`);
  const totals = commissionTotals((allRes.data ?? []) as CommissionRow[]);
  const rows = (listRes.data ?? []) as CommissionRow[];

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin/provvigioni" />
      <section className="ed-card flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("editor.adm.comm.title")}</h2>
        <p className="text-sm text-muted">{t("editor.adm.comm.intro")}</p>
        <Link href="/app/admin/provvigioni/csv" className="ed-button self-start" data-variant="soft" prefetch={false} data-testid="commissions-csv">
          {t("editor.adm.comm.csv")}
        </Link>
      </section>
      <section className="ed-card flex flex-col gap-2" aria-labelledby="comm-totals">
        <h2 id="comm-totals" className="font-semibold">
          {t("editor.adm.comm.byAgent")}
        </h2>
        {totals.length === 0 ? (
          <p className="text-muted">{t("editor.adm.comm.empty")}</p>
        ) : (
          <ul className="divide-y divide-line" data-testid="commission-totals">
            {totals.map((x) => (
              <li key={`${x.partnerId}-${x.currency}`} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="min-w-0 break-all font-semibold">{x.email || x.code}</span>
                  <span className="text-sm tabular-nums">
                    {t("editor.adm.comm.due")}: <strong>{money(x.due, x.currency, locale)}</strong> · {t("editor.adm.comm.paid")}: {money(x.paid, x.currency, locale)}
                  </span>
                </div>
                {x.due !== 0 ? (
                  <ActionForm
                    action={adminPayCommissions.bind(null, x.partnerId, x.currency)}
                    submitLabel={t("editor.adm.comm.markPaid")}
                    pendingLabel={t("editor.saving")}
                    variant="soft"
                    testId={`commission-pay-${x.code}`}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="ed-card flex flex-col gap-3" aria-labelledby="comm-rows">
        <h2 id="comm-rows" className="font-semibold">
          {t("editor.adm.comm.rows")}
        </h2>
        <nav className="grid grid-cols-3 gap-2">
          {STATUSES.map((s) => (
            <Link key={s} href={`/app/admin/provvigioni?stato=${s}`} className="ed-button" data-variant={s === status ? undefined : "soft"} aria-current={s === status ? "page" : undefined}>
              {t(`editor.adm.comm.status.${s}`)}
            </Link>
          ))}
        </nav>
        {rows.length === 0 ? (
          <p className="text-muted">{t("editor.adm.comm.empty")}</p>
        ) : (
          <ul className="divide-y divide-line" data-testid="commission-rows">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 py-2 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="min-w-0 break-all font-semibold">{r.partner_email ?? r.partner_code}</span>
                  <span className="font-semibold tabular-nums">{money(r.amount_cents, r.currency, locale)}</span>
                </div>
                <span className="text-muted">
                  {day(r.created_at, locale)} · {r.invoice_code} · {r.organization_name ?? "—"} ·{" "}
                  {r.role === "territory"
                    ? t("editor.adm.comm.territory", { zone: r.territory_name ?? "", percent: Number(r.percent), share: Math.round(Number(r.share) * 100) })
                    : t("editor.adm.comm.referral", { percent: Number(r.percent) })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
