import Link from "next/link";
import { Suspense } from "react";
import { Download, TriangleAlert } from "lucide-react";
import QRCode from "qrcode";

import { ActionForm } from "@/components/editor/action-form";
import { editorTranslator, requireProfile, textIn } from "@/lib/editor/context";
import { serverEnv } from "@/lib/env";
import { isFinalQrBase, qrUrl, shortQrAddress } from "@/lib/qr";

import { createQr, saveQr, toggleQr } from "../../../actions";
import { LoadingBlock } from "../../../loading-block";

/*
 * QR del profilo (T3). Il QR principale nasce con il profilo e non si
 * spegne; gli altri servono per le campagne (volantini, tavoli, eventi).
 * Si cambia solo la destinazione: il codice stampato resta lo stesso.
 */

export default function Page({ params }: PageProps<"/app/p/[id]/qr">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <QrList params={params} />
    </Suspense>
  );
}

type Qr = { id: string; code: string; tile_id: string | null; name: string | null; is_primary: boolean; is_wifi: boolean; active: boolean };

async function QrList({ params }: { params: PageProps<"/app/p/[id]/qr">["params"] }) {
  const { id } = await params;
  const [{ supabase, profile }, { t }] = await Promise.all([requireProfile(id, `/app/p/${id}/qr`), editorTranslator()]);
  const lang = profile.defaultLanguage;
  const since = daysAgo(29);

  const [{ data: codes }, { data: tiles }, { data: scans }, { data: showcase }] = await Promise.all([
    supabase
      .from("qr_codes")
      .select("id, code, tile_id, name, is_primary, is_wifi, active")
      .eq("profile_id", profile.id)
      .order("is_primary", { ascending: false })
      .order("is_wifi", { ascending: false })
      .order("created_at"),
    supabase
      .from("tiles")
      .select("id, label, type")
      .eq("screen_id", profile.screenId)
      .in("type", ["panel", "wifi", "menu"])
      .order("position")
      .order("created_at"),
    supabase.from("events").select("qr_id, count").eq("profile_id", profile.id).eq("kind", "scan").gte("day", since),
    // G1: la casa di una vetrina mostra anche il QR generico del titolare, uguale in tutte le case.
    profile.showcaseProfileId
      ? supabase
          .from("qr_codes")
          .select("id, code, profile_id, profiles(name)")
          .eq("profile_id", profile.showcaseProfileId)
          .eq("is_primary", true)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const base = serverEnv().QR_BASE_URL;
  const final = isFinalQrBase(base);
  const total = new Map<string, number>();
  for (const row of scans ?? []) if (row.qr_id) total.set(row.qr_id, (total.get(row.qr_id) ?? 0) + row.count);
  const targets = (tiles ?? []).map((tile) => ({ id: tile.id, label: textIn(tile.label as Record<string, string>, lang) }));
  const list = (codes ?? []) as Qr[];
  const preview = (code: string) => QRCode.toString(qrUrl(base, code), { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  const previews = await Promise.all(list.map((qr) => preview(qr.code)));
  const showcasePreview = showcase ? await preview(showcase.code) : null;
  const showcaseName = showcase ? textIn((showcase.profiles as unknown as { name: Record<string, string> } | null)?.name ?? {}, lang) : "";
  const fileLinks = (files: string, prefix: string) => (
    <div className="grid grid-cols-2 gap-2">
      {[
        ["qr.png", t("editor.qr.filePng")],
        ["qr.svg", t("editor.qr.fileSvg")],
        ["a6.pdf", t("editor.qr.fileCardPdf")],
        ["a6.svg", t("editor.qr.fileCard")],
        ["sticker.pdf", t("editor.qr.fileStickerPdf")],
        ["sticker.svg", t("editor.qr.fileSticker")],
      ].map(([file, label]) => (
        <a key={file} href={`${files}/${file}`} download className="ed-button" data-variant="soft" data-testid={`${prefix}-${file}`}>
          <Download aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 truncate">{label}</span>
        </a>
      ))}
    </div>
  );

  const destination = (qr: Qr) =>
    qr.tile_id ? (targets.find((tile) => tile.id === qr.tile_id)?.label ?? t("editor.qr.toScreen")) : t("editor.qr.toScreen");

  const targetSelect = (current: string | null, testId: string) => (
    <label className="ed-field">
      {t("editor.qr.opens")}
      <select className="ed-input" name="tile" defaultValue={current ?? ""} data-testid={testId}>
        <option value="">{t("editor.qr.toScreen")}</option>
        {targets.map((tile) => (
          <option key={tile.id} value={tile.id}>
            {t("editor.qr.toTile", { name: tile.label })}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, lang)}
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">{t("editor.hub.qr")}</h1>
        <p className="ed-hint">{t("editor.qr.intro")}</p>
      </header>

      {!final ? (
        <p className="ed-message flex gap-2" data-kind="error" role="note" data-testid="qr-proof">
          <TriangleAlert aria-hidden="true" className="size-5 shrink-0" />
          {t("editor.qr.proofHint")}
        </p>
      ) : null}
      {profile.status !== "published" ? <p className="ed-hint">{t("editor.qr.draftHint")}</p> : null}

      {list.map((qr, index) => {
        const files = `/app/p/${profile.id}/qr/${qr.id}`;
        return (
          <section
            key={qr.id}
            className="ed-card"
            data-testid={`qr-${qr.is_primary ? "primary" : qr.is_wifi ? "wifi" : "campaign"}`}
            data-code={qr.code}
          >
            <div className="flex items-start gap-3">
              <div
                className="w-28 shrink-0 rounded-lg bg-white p-1 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full"
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: previews[index] }}
              />
              <div className="flex min-w-0 flex-col gap-1 text-sm">
                <h2 className="text-base font-semibold break-words">
                  {qr.is_primary ? t("editor.qr.primary") : qr.is_wifi ? t("editor.qr.wifi") : qr.name}
                  {!qr.active ? (
                    <span className="ed-badge ms-2" data-status="suspended">
                      {t("editor.qr.off")}
                    </span>
                  ) : null}
                </h2>
                <p className="font-mono [overflow-wrap:anywhere]" data-testid="qr-address">
                  {shortQrAddress(base, qr.code)}
                </p>
                <p>
                  {t("editor.qr.opens")}: <strong data-testid="qr-destination">{destination(qr)}</strong>
                </p>
                <p className="text-muted" data-testid="qr-scans">
                  {t("editor.qr.scans", { count: total.get(qr.id) ?? 0 })}
                </p>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold">{t("editor.qr.download")}</h3>
              {fileLinks(files, "qr-file")}
              <p className="ed-hint mt-2">{t("editor.qr.filesHint")}</p>
            </div>

            {qr.is_wifi ? (
              <p className="ed-hint" data-testid="qr-wifi-hint">
                {t("editor.qr.wifiHint")}
              </p>
            ) : (
              <details>
                <summary className="min-h-11 cursor-pointer content-center font-semibold" data-testid="qr-edit">
                  {t("editor.qr.edit")}
                </summary>
                <ActionForm
                  action={saveQr.bind(null, profile.id, qr.id)}
                  submitLabel={t("editor.save")}
                  pendingLabel={t("editor.saving")}
                  testId="qr-edit-form"
                >
                  {!qr.is_primary ? (
                    <label className="ed-field">
                      {t("editor.qr.name")}
                      <input className="ed-input" name="name" required maxLength={60} defaultValue={qr.name ?? ""} />
                    </label>
                  ) : null}
                  {targetSelect(qr.tile_id, "qr-target")}
                  <p className="ed-hint">{t("editor.qr.sameCode")}</p>
                </ActionForm>
                {!qr.is_primary ? (
                  <form action={toggleQr.bind(null, profile.id, qr.id, !qr.active)} className="mt-3">
                    <button type="submit" className="ed-button w-full" data-variant="soft" data-testid="qr-toggle">
                      {qr.active ? t("editor.qr.turnOff") : t("editor.qr.turnOn")}
                    </button>
                    {qr.active ? <p className="ed-hint mt-2">{t("editor.qr.turnOffHint")}</p> : null}
                  </form>
                ) : null}
              </details>
            )}
          </section>
        );
      })}

      {showcase && showcasePreview ? (
        <section className="ed-card" data-testid="qr-showcase" data-code={showcase.code}>
          <div className="flex items-start gap-3">
            <div
              className="w-28 shrink-0 rounded-lg bg-white p-1 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full"
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: showcasePreview }}
            />
            <div className="flex min-w-0 flex-col gap-1 text-sm">
              <h2 className="text-base font-semibold break-words">{t("editor.qr.showcase", { name: showcaseName })}</h2>
              <p className="font-mono [overflow-wrap:anywhere]">{shortQrAddress(base, showcase.code)}</p>
              <p className="text-muted">{t("editor.qr.showcaseHint")}</p>
            </div>
          </div>
          {fileLinks(`/app/p/${showcase.profile_id}/qr/${showcase.id}`, "qr-showcase-file")}
        </section>
      ) : null}

      <section className="ed-card">
        <h2 className="font-semibold">{t("editor.qr.newTitle")}</h2>
        <p className="ed-hint">{t("editor.qr.newHint")}</p>
        <ActionForm
          action={createQr.bind(null, profile.id)}
          submitLabel={t("editor.qr.create")}
          pendingLabel={t("editor.saving")}
          testId="qr-new-form"
        >
          <label className="ed-field">
            {t("editor.qr.name")}
            <input className="ed-input" name="name" required maxLength={60} placeholder={t("editor.qr.namePlaceholder")} data-testid="qr-new-name" />
          </label>
          {targetSelect(null, "qr-new-target")}
        </ActionForm>
      </section>
    </div>
  );
}

/** Data di n giorni fa (AAAA-MM-GG), per le scansioni recenti. */
function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}
