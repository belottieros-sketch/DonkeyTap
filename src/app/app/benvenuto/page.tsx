import Link from "next/link";
import { cookies } from "next/headers";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { INVITE_COOKIE } from "@/lib/editor/constants";
import { editorTranslator, requireUser } from "@/lib/editor/context";

import { startOrganization } from "../actions";
import { LoadingBlock } from "../loading-block";

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Welcome />
    </Suspense>
  );
}

async function Welcome() {
  await requireUser("/app/benvenuto");
  const [{ t }, cookieStore] = await Promise.all([editorTranslator(), cookies()]);
  const invite = cookieStore.get(INVITE_COOKIE)?.value ?? "";
  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.welcome.title")}</h1>
      <p className="text-muted">{t("editor.welcome.intro")}</p>
      <div className="ed-card">
        <ActionForm
          action={startOrganization}
          submitLabel={t("editor.welcome.start")}
          pendingLabel={t("editor.saving")}
          testId="welcome-form"
        >
          <label className="ed-field">
            {t("auth.inviteCode")}
            <input className="ed-input uppercase" name="invite" defaultValue={invite} required autoComplete="off" data-testid="welcome-invite" />
          </label>
          <label className="ed-field">
            {t("editor.welcome.orgName")}
            <input className="ed-input" name="name" required maxLength={120} data-testid="welcome-name" />
            <span className="ed-hint">{t("editor.welcome.orgNameHint")}</span>
          </label>
          <label className="ed-check">
            <input type="checkbox" name="contract" required data-testid="welcome-contract" />
            <span>
              {t("editor.welcome.contractAccept")} ·{" "}
              <Link href="/contratto" target="_blank" className="underline">
                {t("editor.welcome.contractLink")}
              </Link>
            </span>
          </label>
        </ActionForm>
      </div>
    </div>
  );
}
