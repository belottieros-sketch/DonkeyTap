import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";
import { CONTACT_TOPICS } from "@/lib/site/contact";
import { SITE_SOURCES } from "@/lib/site/origin";

import { LoadingBlock } from "../../loading-block";
import { adminSetContactStatus } from "../admin-actions";
import { AdminNav } from "../admin-nav";

/* Admin → Messaggi (fase 5): i messaggi del modulo di contatto del sito. */

type Message = {
  id: string;
  created_at: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  language: string;
  came_from: string;
  campaign: string | null;
  status: "new" | "read" | "closed";
};

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <AdminMessages />
    </Suspense>
  );
}

async function AdminMessages() {
  const { supabase } = await requireAdmin("/app/admin/messaggi");
  const [{ t, locale }, { data }] = await Promise.all([editorTranslator(), supabase.rpc("admin_list_contact_messages")]);
  const messages = (data ?? []) as Message[];
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  const topic = (key: string) => t(`site.contactForm.topics.${CONTACT_TOPICS.find((k) => k === key) ?? "other"}`);
  const source = (key: string) => t(`editor.adm.site.sources.${SITE_SOURCES.find((s) => s === key) ?? "direct"}`);

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin/messaggi" />
      <section className="ed-card flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t("editor.adm.messages.title")}</h2>
        <p className="text-sm text-muted">{t("editor.adm.messages.intro")}</p>
      </section>
      {messages.length === 0 ? <p className="text-muted">{t("editor.adm.messages.empty")}</p> : null}
      <ul className="flex flex-col gap-3" data-testid="admin-messages">
        {messages.map((m) => (
          <li key={m.id} className="ed-card flex flex-col gap-2" data-testid="admin-message" data-status={m.status}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold break-words">{m.name}</p>
              <span className="ed-badge">{t(`editor.adm.messages.${m.status}`)}</span>
            </div>
            <p className="text-sm text-muted">
              {date.format(new Date(m.created_at))} · {m.language.toUpperCase()} · {topic(m.topic)} · {source(m.came_from)}
              {m.campaign ? ` (${m.campaign})` : null}
            </p>
            <p className="text-sm break-words">
              <a href={`mailto:${m.email}`} className="underline">
                {m.email}
              </a>
            </p>
            <p className="whitespace-pre-line break-words">{m.message}</p>
            {m.status !== "closed" ? (
              <div className="flex flex-wrap gap-2">
                {m.status === "new" ? (
                  <ActionForm
                    action={adminSetContactStatus.bind(null, m.id, "read")}
                    submitLabel={t("editor.adm.messages.markRead")}
                    pendingLabel={t("editor.saving")}
                    testId="admin-message-read"
                  />
                ) : null}
                <ActionForm
                  action={adminSetContactStatus.bind(null, m.id, "closed")}
                  submitLabel={t("editor.adm.messages.close")}
                  pendingLabel={t("editor.saving")}
                  variant="danger"
                  testId="admin-message-close"
                />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
