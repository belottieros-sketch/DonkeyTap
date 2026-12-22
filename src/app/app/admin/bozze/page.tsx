import { Suspense } from "react";

import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";

import { LoadingBlock } from "../../loading-block";
import { GiftCodeForm } from "../../partner/gift-code-form";
import { createGift } from "../../partner-actions";
import { AdminNav } from "../admin-nav";

/* Admin (T6): prepara bozze regalo (anche a nome di un partner) e le vede tutte. */

type Draft = {
  organization_id: string;
  name: string;
  status: "pending" | "expired" | "redeemed";
  expires_at: string;
  redeemed_at: string | null;
  creator_email: string | null;
  partner_code: string | null;
};
type Partner = { id: string; email: string; code: string; active: boolean };

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <AdminGifts />
    </Suspense>
  );
}

async function AdminGifts() {
  const { supabase } = await requireAdmin("/app/admin/bozze");
  const [{ t, locale }, { data: drafts }, { data: partners }] = await Promise.all([
    editorTranslator(),
    supabase.rpc("admin_list_gift_drafts"),
    supabase.rpc("admin_list_partners"),
  ]);
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });
  const list = (drafts ?? []) as Draft[];

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adminPage.title")}</h1>
      <AdminNav t={t} current="/app/admin/bozze" />
      <section className="ed-card">
        <p className="ed-hint">{t("editor.partner.giftsIntro")}</p>
        <GiftCodeForm
          action={createGift}
          labels={{
            submit: t("editor.partner.giftCreate"),
            pending: t("editor.saving"),
            code: t("editor.partner.giftCode"),
            once: t("editor.partner.giftCodeOnce"),
            link: t("editor.partner.giftLink"),
            copy: t("editor.partner.copy"),
            copied: t("editor.partner.copied"),
            share: t("editor.partner.share"),
          }}
          testId="admin-gift-form"
        >
          <label className="ed-field">
            {t("editor.partner.giftName")}
            <input className="ed-input" name="name" required maxLength={120} autoComplete="off" />
          </label>
          <label className="ed-field">
            {t("editor.adm.gifts.partner")}
            <select className="ed-input" name="partner" defaultValue="">
              <option value="">{t("editor.adm.gifts.noPartner")}</option>
              {((partners ?? []) as Partner[])
                .filter((p) => p.active)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.email}
                  </option>
                ))}
            </select>
          </label>
        </GiftCodeForm>
      </section>
      <section className="ed-card">
        <h2 className="font-semibold">{t("editor.adm.gifts.list")}</h2>
        {list.length === 0 ? <p className="text-muted">{t("editor.partner.giftsEmpty")}</p> : null}
        <ul className="divide-y divide-line" data-testid="admin-gifts">
          {list.map((g) => (
            <li key={g.organization_id} className="flex flex-col py-2 text-sm">
              <span className="flex flex-wrap justify-between gap-2">
                <span className="font-medium break-words">{g.name}</span>
                <span className="ed-badge">{t(`editor.partner.giftStatus.${g.status}`)}</span>
              </span>
              <span className="text-muted break-all">
                {t("editor.adm.gifts.by", { email: g.creator_email ?? "—" })}
                {g.partner_code ? ` · ${g.partner_code}` : ""} ·{" "}
                {g.redeemed_at
                  ? t("editor.partner.giftRedeemedOn", { date: date.format(new Date(g.redeemed_at)) })
                  : t("editor.partner.giftExpires", { date: date.format(new Date(g.expires_at)) })}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
