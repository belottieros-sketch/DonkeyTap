import Link from "next/link";
import { screenPath } from "@/lib/paths";
import { Suspense } from "react";
import { ChevronRight, ExternalLink, Eye } from "lucide-react";

import { ActionForm } from "@/components/editor/action-form";
import { ShareLinks } from "@/components/share-links";
import { publicEnv } from "@/lib/env";
import { editorTranslator, requireProfile, textIn } from "@/lib/editor/context";

import { deleteProfile, setStatus } from "../../actions";
import { LoadingBlock } from "../../loading-block";

export default function Page({ params }: PageProps<"/app/p/[id]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Hub params={params} />
    </Suspense>
  );
}

async function Hub({ params }: { params: PageProps<"/app/p/[id]">["params"] }) {
  const { id } = await params;
  const [{ profile, supabase }, { t }] = await Promise.all([requireProfile(id, `/app/p/${id}`), editorTranslator()]);
  // Icona Modulo: richieste nuove (il numero accanto a «Richieste»).
  const { count: freshRequests } = await supabase
    .from("form_submissions")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", profile.id)
    .eq("status", "new");
  const status = {
    draft: t("editor.statusDraft"),
    published: t("editor.statusPublished"),
    suspended: t("editor.statusSuspended"),
  }[profile.status];
  const hint = {
    draft: t("editor.hub.draftHint"),
    published: t("editor.hub.publishedHint"),
    suspended: t("editor.hub.suspendedHint"),
  }[profile.status];
  const base = `/app/p/${profile.id}`;

  return (
    <div className="ed-page">
      <Link href="/app" className="text-sm font-semibold text-muted">
        ← {t("editor.myPages")}
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold break-words" data-testid="hub-name">
          {textIn(profile.name, profile.defaultLanguage)}
        </h1>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span className="ed-badge" data-status={profile.status} data-testid="hub-status">
            {status}
          </span>
          <span className="break-all">/{profile.slug}</span>
        </p>
      </header>

      <section className="ed-card">
        <p className="text-sm">{hint}</p>
        {profile.pendingGift ? (
          <p className="ed-message" role="note" data-testid="hub-gift">
            {t("editor.gift.hubHint")}
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          <Link href={`${base}/anteprima`} className="ed-button" data-variant="soft" data-testid="hub-preview">
            <Eye aria-hidden="true" className="size-4" />
            {t("editor.hub.preview")}
          </Link>
          {profile.status === "draft" && !profile.pendingGift ? (
            <form action={setStatus.bind(null, profile.id, "published")}>
              <button type="submit" className="ed-button w-full" data-testid="hub-publish">
                {t("editor.hub.publish")}
              </button>
            </form>
          ) : profile.status === "published" ? (
            <form action={setStatus.bind(null, profile.id, "draft")}>
              <button type="submit" className="ed-button w-full" data-variant="soft" data-testid="hub-unpublish">
                {t("editor.hub.unpublish")}
              </button>
            </form>
          ) : null}
        </div>
        {profile.status === "published" ? (
          <a href={screenPath(profile.slug)} target="_blank" rel="noopener" className="ed-link text-sm font-semibold" data-testid="hub-open">
            {t("editor.hub.openPublic")}
            <ExternalLink aria-hidden="true" className="size-4" />
          </a>
        ) : null}
      </section>

      {/* Condividi (2026-12-25): QR da far inquadrare e link per WhatsApp e gli altri messaggi. */}
      <section className="ed-card flex flex-col gap-3" data-testid="hub-share">
        <h2 className="text-lg font-semibold">{t("editor.hub.shareTitle")}</h2>
        {profile.status === "published" ? (
          <>
            <p className="text-sm text-muted">{t("editor.hub.shareIntro")}</p>
            <ShareLinks
              url={`${publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}${screenPath(profile.slug)}`}
              title={textIn(profile.name, profile.defaultLanguage)}
              testId="hub-share-links"
              labels={{
                qrHint: t("screen.shareQrHint"),
                whatsapp: "WhatsApp",
                telegram: "Telegram",
                email: t("screen.shareEmail"),
                sms: t("screen.shareSms"),
                copy: t("screen.shareCopy"),
                copied: t("screen.linkCopied"),
                more: t("screen.shareMore"),
                failed: t("screen.shareFailed"),
              }}
            />
          </>
        ) : (
          <p className="text-sm text-muted" data-testid="hub-share-draft">
            {t("editor.hub.shareDraft")}
          </p>
        )}
      </section>

      <nav className="ed-card" aria-label={t("editor.myPages")}>
        <ul className="divide-y divide-line">
          {[
            [`${base}/statistiche`, t("editor.hub.stats"), "hub-stats"],
            [`${base}/dati`, t("editor.hub.details"), "hub-details"],
            [`${base}/icone`, t("editor.hub.tiles"), "hub-tiles"],
            [`${base}/aspetto`, t("editor.hub.look"), "hub-look"],
            [`${base}/qr`, t("editor.hub.qr"), "hub-qr"],
            [`${base}/pin`, t("editor.hub.pin"), "hub-pin"],
          ].map(([href, label, testId]) => (
            <li key={href}>
              <Link href={href} className="ed-link font-medium" data-testid={testId}>
                {label}
                <ChevronRight aria-hidden="true" className="size-4 text-muted" />
              </Link>
            </li>
          ))}
          <li>
            <Link href={`${base}/richieste`} className="ed-link font-medium" data-testid="hub-requests">
              {t("editor.hub.requests")}
              <span className="flex items-center gap-2">
                {freshRequests ? (
                  <span className="rounded-full px-2 text-sm font-semibold text-white" style={{ background: "var(--ed-accent)" }} data-testid="hub-requests-new">
                    {freshRequests}
                  </span>
                ) : null}
                <ChevronRight aria-hidden="true" className="size-4 text-muted" />
              </span>
            </Link>
          </li>
          {profile.role === "owner" ? (
            <li>
              <Link href={`${base}/tipo`} className="ed-link font-medium" data-testid="hub-kind">
                <span className="flex flex-col">
                  {t("editor.hub.kind")}
                  <span className="text-sm font-normal text-muted">{t("editor.kind.examples")}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted" />
              </Link>
            </li>
          ) : null}
        </ul>
      </nav>

      {profile.role === "owner" ? (
        <details className="ed-card">
          <summary className="min-h-11 cursor-pointer content-center font-semibold text-error">{t("editor.hub.deletePage")}</summary>
          <ActionForm
            action={deleteProfile.bind(null, profile.id)}
            submitLabel={t("editor.hub.deletePage")}
            pendingLabel={t("editor.saving")}
            variant="danger"
            testId="delete-form"
          >
            <p className="text-sm text-muted">{t("editor.hub.deleteHint")}</p>
            <label className="ed-check">
              <input type="checkbox" name="confirm" />
              {t("editor.hub.deleteConfirm")}
            </label>
          </ActionForm>
        </details>
      ) : null}
    </div>
  );
}
