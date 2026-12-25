import Link from "next/link";
import { Suspense } from "react";
import { Download, Mail, Phone } from "lucide-react";

import { ActionForm } from "@/components/editor/action-form";
import { serverEnv } from "@/lib/env";
import { canSeal } from "@/lib/form-seal";
import { editorTranslator, requireProfile, textIn } from "@/lib/editor/context";
import { savedAnswersSchema, type SavedAnswer } from "@/lib/tiles/form";

import { deleteRequest, saveNotifyEmail, setRequestStatus } from "../../../form-editor-actions";
import { LoadingBlock } from "../../../loading-block";

export default function Page({ params }: PageProps<"/app/p/[id]/richieste">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Requests params={params} />
    </Suspense>
  );
}

type Row = { id: string; created_at: string; tile_label: string; status: "new" | "read" | "closed"; answers: SavedAnswer[] };

async function Requests({ params }: { params: PageProps<"/app/p/[id]/richieste">["params"] }) {
  const { id } = await params;
  const [{ supabase, profile }, { t, locale }] = await Promise.all([requireProfile(id, `/app/p/${id}/richieste`), editorTranslator()]);
  const lang = profile.defaultLanguage;
  const [{ data }, { data: settings }, { data: org }] = await Promise.all([
    supabase.from("form_submissions").select("id, created_at, tile_label, status, answers").eq("profile_id", profile.id).order("created_at", { ascending: false }).limit(300),
    supabase.from("form_settings").select("notify_email").eq("profile_id", profile.id).maybeSingle(),
    supabase.from("organizations").select("timezone").eq("id", profile.organizationId).maybeSingle(),
  ]);
  const rows: Row[] = (data ?? []).map((r) => ({ ...(r as Omit<Row, "answers">), answers: savedAnswersSchema.safeParse(r.answers).data ?? [] }));
  const order = { new: 0, read: 1, closed: 2 } as const;
  rows.sort((a, b) => order[a.status] - order[b.status]);
  const when = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: (org?.timezone as string | undefined) ?? "Atlantic/Canary" });
  const day = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const show = (a: SavedAnswer) =>
    a.type === "checkbox" ? t("editor.requests.yes") : a.type === "date" && /^\d{4}-\d{2}-\d{2}$/.test(a.value) ? day.format(new Date(`${a.value}T00:00:00Z`)) : a.value;
  const mailReady = canSeal() && Boolean(serverEnv().RESEND_API_KEY);
  const fresh = rows.filter((r) => r.status === "new").length;

  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, lang)}
      </Link>
      <h1 className="text-2xl font-bold">{t("editor.requests.title")}</h1>
      <p className="ed-hint" data-testid="requests-count">
        {rows.length ? t("editor.requests.count", { total: rows.length, fresh }) : t("editor.requests.empty")}
      </p>

      <section className="ed-card" aria-labelledby="notify-title">
        <h2 id="notify-title" className="font-semibold">{t("editor.requests.notifyTitle")}</h2>
        <ActionForm action={saveNotifyEmail.bind(null, profile.id)} submitLabel={t("editor.save")} pendingLabel={t("editor.saving")} testId="notify-form">
          <label className="ed-field">
            {t("editor.requests.notifyLabel")}
            <input className="ed-input" name="notify_email" type="email" autoComplete="email" maxLength={254} defaultValue={(settings?.notify_email as string | null) ?? ""} data-testid="notify-email" />
            <span className="ed-hint">{mailReady ? t("editor.requests.notifyHint") : t("editor.requests.notifyOff")}</span>
          </label>
        </ActionForm>
      </section>

      {rows.length ? (
        <a href={`/app/p/${profile.id}/richieste/csv`} className="ed-button" data-variant="soft" data-testid="requests-csv">
          <Download aria-hidden="true" className="size-4" />
          {t("editor.requests.csv")}
        </a>
      ) : null}

      <ul className="flex flex-col gap-3">
        {rows.map((r) => {
          const email = r.answers.find((a) => a.type === "email")?.value;
          const phone = r.answers.find((a) => a.type === "phone")?.value.replace(/[^\d+]/g, "");
          return (
            <li key={r.id} className="ed-card flex flex-col gap-2" data-testid="request" data-status={r.status}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold">{r.tile_label}</span>
                <span className="text-sm text-muted">
                  {when.format(new Date(r.created_at))} · {t(`editor.requests.status.${r.status}`)}
                </span>
              </div>
              <dl className="grid gap-1 text-sm">
                {r.answers.map((a) => (
                  <div key={a.id} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2">
                    <dt className="text-muted">{a.label}</dt>
                    <dd className="dt-break whitespace-pre-line">{show(a)}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap gap-2">
                {email ? (
                  <a href={`mailto:${email}`} className="ed-button" data-variant="soft">
                    <Mail aria-hidden="true" className="size-4" />
                    {t("editor.requests.reply")}
                  </a>
                ) : null}
                {phone ? (
                  <a href={`tel:${phone}`} className="ed-button" data-variant="soft">
                    <Phone aria-hidden="true" className="size-4" />
                    {t("editor.requests.call")}
                  </a>
                ) : null}
                {r.status === "new" ? (
                  <form action={setRequestStatus.bind(null, profile.id, r.id, "read")}>
                    <button type="submit" className="ed-button" data-variant="soft" data-testid="request-read">{t("editor.requests.markRead")}</button>
                  </form>
                ) : null}
                {r.status !== "closed" ? (
                  <form action={setRequestStatus.bind(null, profile.id, r.id, "closed")}>
                    <button type="submit" className="ed-button" data-variant="soft" data-testid="request-close">{t("editor.requests.close")}</button>
                  </form>
                ) : (
                  <form action={setRequestStatus.bind(null, profile.id, r.id, "read")}>
                    <button type="submit" className="ed-button" data-variant="soft" data-testid="request-reopen">{t("editor.requests.reopen")}</button>
                  </form>
                )}
                <form action={deleteRequest.bind(null, profile.id, r.id)}>
                  <button type="submit" className="ed-button" data-variant="danger" data-testid="request-delete">{t("editor.requests.delete")}</button>
                </form>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="ed-hint">{t("editor.requests.retention")}</p>
    </div>
  );
}
