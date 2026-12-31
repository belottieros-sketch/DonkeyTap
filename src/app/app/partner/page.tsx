import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Coins, Gift, MapPinned, UsersRound } from "lucide-react";

import { ActionForm } from "@/components/editor/action-form";
import { CopyText } from "@/components/editor/copy-text";
import { editorTranslator, requireUser } from "@/lib/editor/context";
import { publicEnv } from "@/lib/env";
import { money } from "@/lib/billing";
import { parseMyPartner, parseGiftDrafts } from "@/lib/partners";
import { territoryName } from "@/lib/territories";

import { LoadingBlock } from "../loading-block";
import { createGift, deleteGift, renewGift } from "../partner-actions";
import { GiftCodeForm } from "./gift-code-form";

type MyZone = {
  id: string;
  name: string;
  names: Record<string, string>;
  percent: number;
  starts_on: string;
  customers: { name: string; pages: number; plan: string | null }[];
};
type MyCommission = {
  id: string;
  created_at: string;
  status: "due" | "paid";
  role: "referral" | "territory";
  percent: number;
  amount_cents: number;
  currency: string;
  customer: string | null;
  territory: string | null;
};

/*
 * Area partner (T6): codice, link da condividere, clienti portati; per gli
 * agenti anche le bozze regalo. Nessun compenso finché non ci sono pagamenti.
 */

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <PartnerArea />
    </Suspense>
  );
}

async function PartnerArea() {
  const { supabase } = await requireUser("/app/partner");
  const [{ t, locale }, mine, drafts, zonesRes, commRes] = await Promise.all([
    editorTranslator(),
    supabase.rpc("my_partner"),
    supabase.rpc("my_gift_drafts"),
    supabase.rpc("my_territories"),
    supabase.rpc("my_commissions"),
  ]);
  const zones = (zonesRes.data ?? []) as MyZone[];
  const commissions = (commRes.data ?? []) as MyCommission[];
  const totals = new Map<string, { due: number; paid: number }>();
  for (const c of commissions) {
    const cur = totals.get(c.currency) ?? { due: 0, paid: 0 };
    if (c.status === "paid") cur.paid += c.amount_cents;
    else cur.due += c.amount_cents;
    totals.set(c.currency, cur);
  }
  const partner = parseMyPartner(mine.data);
  if (!partner) notFound();
  const gifts = parseGiftDrafts(drafts.data);
  const link = `${publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/crea?ref=${partner.code}`;
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
  const copy = { copy: t("editor.partner.copy"), copied: t("editor.partner.copied"), share: t("editor.partner.share") };
  const codeLabels = {
    ...copy,
    pending: t("editor.saving"),
    code: t("editor.partner.giftCode"),
    once: t("editor.partner.giftCodeOnce"),
    link: t("editor.partner.giftLink"),
  };

  return (
    <div className="ed-page">
      <Link href="/app" className="text-sm font-semibold text-muted">
        ← {t("editor.myPages")}
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{t("editor.partner.title")}</h1>
        <p className="flex flex-wrap items-center gap-2">
          <span className="ed-badge" data-testid="partner-kind">
            {t(`editor.partner.kind.${partner.kind === "agent" ? "agent" : "referrer"}`)}
          </span>
        </p>
        <p className="ed-hint">{t("editor.partner.intro")}</p>
      </header>

      {!partner.active ? (
        <p className="ed-message" data-kind="error" role="alert">
          {t("editor.partner.inactive")}
        </p>
      ) : null}

      <section className="ed-card">
        <h2 className="font-semibold">{t("editor.partner.code")}</h2>
        <CopyText value={partner.code} labels={copy} testId="partner-code" />
        <p className="ed-hint">{t("editor.partner.codeHint")}</p>
        <h2 className="font-semibold">{t("editor.partner.link")}</h2>
        <CopyText value={link} labels={copy} share testId="partner-link" />
      </section>

      <section className="ed-card" aria-labelledby="partner-clients">
        <h2 id="partner-clients" className="flex items-center gap-2 font-semibold">
          <UsersRound aria-hidden="true" className="size-5" />
          {t("editor.partner.clients")}
        </h2>
        {partner.clients.length === 0 ? (
          <p className="text-sm text-muted">{t("editor.partner.clientsEmpty")}</p>
        ) : (
          <ul className="divide-y divide-line" data-testid="partner-clients">
            {partner.clients.map((client, index) => (
              <li key={index} className="flex justify-between gap-3 py-2">
                <span className="min-w-0 break-words font-medium">{client.name}</span>
                <span className="shrink-0 text-right text-sm text-muted">
                  {date.format(new Date(client.createdAt))}
                  <br />
                  {t(`editor.partner.source.${client.source}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {zones.length > 0 ? (
        <section className="ed-card" aria-labelledby="partner-zones">
          <h2 id="partner-zones" className="flex items-center gap-2 font-semibold">
            <MapPinned aria-hidden="true" className="size-5" />
            {t("editor.partner.zones")}
          </h2>
          <p className="ed-hint">{t("editor.partner.zonesIntro")}</p>
          <ul className="flex flex-col gap-3" data-testid="partner-zones">
            {zones.map((z) => (
              <li key={z.id} className="rounded-xl border border-line p-3">
                <p className="flex flex-wrap justify-between gap-2">
                  <span className="min-w-0 break-words font-semibold">{territoryName(z, locale)}</span>
                  <span className="ed-badge">{Number(z.percent)} %</span>
                </p>
                {z.customers.length === 0 ? (
                  <p className="text-sm text-muted">{t("editor.partner.zoneEmpty")}</p>
                ) : (
                  <ul className="mt-2 text-sm">
                    {z.customers.map((c, i) => (
                      <li key={i} className="flex justify-between gap-3">
                        <span className="min-w-0 break-words">{c.name}</span>
                        <span className="shrink-0 text-muted">
                          {t("editor.partner.giftPages", { count: c.pages })} · {c.plan ? c.plan.toUpperCase() : t("editor.adm.cust.free")}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {commissions.length > 0 ? (
        <section className="ed-card" aria-labelledby="partner-commissions">
          <h2 id="partner-commissions" className="flex items-center gap-2 font-semibold">
            <Coins aria-hidden="true" className="size-5" />
            {t("editor.partner.commissions")}
          </h2>
          {[...totals.entries()].map(([cur, v]) => (
            <p key={cur} className="text-sm tabular-nums" data-testid={`partner-commission-total-${cur}`}>
              {t("editor.adm.comm.due")}: <strong>{money(v.due, cur, locale)}</strong> · {t("editor.adm.comm.paid")}: {money(v.paid, cur, locale)}
            </p>
          ))}
          <ul className="divide-y divide-line text-sm" data-testid="partner-commissions">
            {commissions.slice(0, 100).map((c) => (
              <li key={c.id} className="flex justify-between gap-3 py-2">
                <span className="min-w-0 break-words">
                  {c.customer ?? "—"}
                  <span className="block text-muted">
                    {date.format(new Date(c.created_at))} ·{" "}
                    {c.role === "territory" ? `${c.territory ?? ""} · ${Number(c.percent)} %` : t("editor.adm.comm.referral", { percent: Number(c.percent) })}
                  </span>
                </span>
                <span className="shrink-0 text-right tabular-nums">
                  {money(c.amount_cents, c.currency, locale)}
                  <span className="block text-muted">{t(`editor.adm.comm.status.${c.status}`)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {partner.canCreateGifts || gifts.length > 0 ? (
        <section className="ed-card" aria-labelledby="partner-gifts">
          <h2 id="partner-gifts" className="flex items-center gap-2 font-semibold">
            <Gift aria-hidden="true" className="size-5" />
            {t("editor.partner.gifts")}
          </h2>
          <p className="ed-hint">{t("editor.partner.giftsIntro")}</p>
          {partner.canCreateGifts ? (
            <GiftCodeForm action={createGift} labels={{ ...codeLabels, submit: t("editor.partner.giftCreate") }} testId="gift-form">
              <label className="ed-field">
                {t("editor.partner.giftName")}
                <input className="ed-input" name="name" required maxLength={120} autoComplete="off" data-testid="gift-name" />
              </label>
            </GiftCodeForm>
          ) : null}
          {gifts.length === 0 ? (
            <p className="text-sm text-muted">{t("editor.partner.giftsEmpty")}</p>
          ) : (
            <ul className="flex flex-col gap-3" data-testid="gift-list">
              {gifts.map((gift) => (
                <li key={gift.organizationId} className="rounded-xl border border-line p-3" data-testid="gift-item" data-status={gift.status}>
                  <p className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 break-words font-semibold">{gift.name}</span>
                    <span className="ed-badge" data-status={gift.status === "redeemed" ? "published" : undefined}>
                      {t(`editor.partner.giftStatus.${gift.status}`)}
                    </span>
                  </p>
                  <p className="text-sm text-muted">
                    {t("editor.partner.giftPages", { count: gift.profiles })} ·{" "}
                    {gift.status === "redeemed" && gift.redeemedAt
                      ? t("editor.partner.giftRedeemedOn", { date: date.format(new Date(gift.redeemedAt)) })
                      : t("editor.partner.giftExpires", { date: date.format(new Date(gift.expiresAt)) })}
                  </p>
                  {gift.status !== "redeemed" ? (
                    <div className="mt-2 flex flex-col gap-2">
                      <Link href="/app" className="ed-button" data-variant="soft">
                        {t("editor.partner.giftEdit")}
                      </Link>
                      <GiftCodeForm
                        action={renewGift.bind(null, gift.organizationId)}
                        labels={{ ...codeLabels, submit: t("editor.partner.giftRenew") }}
                        variant="soft"
                        testId="gift-renew"
                      />
                      <details>
                        <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-error">
                          {t("editor.partner.giftDelete")}
                        </summary>
                        <ActionForm
                          action={deleteGift.bind(null, gift.organizationId, "/app/partner")}
                          submitLabel={t("editor.partner.giftDelete")}
                          pendingLabel={t("editor.saving")}
                          variant="danger"
                        >
                          <label className="ed-check">
                            <input type="checkbox" name="confirm" />
                            {t("editor.partner.giftDeleteConfirm")}
                          </label>
                        </ActionForm>
                      </details>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
