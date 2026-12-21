import type { Metadata } from "next";
import { Suspense } from "react";

import { EditorShell } from "@/components/editor/shell";
import { editorTranslator } from "@/lib/editor/context";
import { createSessionClient } from "@/lib/supabase/server-client";

import { AuthForm } from "./auth-form";

export const metadata: Metadata = { title: "DonkeyTap", robots: { index: false, follow: false } };

export default function Page({ searchParams }: PageProps<"/accedi">) {
  return (
    <EditorShell>
      <Suspense fallback={<div className="ed-page" />}>
        <SignIn searchParams={searchParams} />
      </Suspense>
    </EditorShell>
  );
}

async function SignIn({ searchParams }: { searchParams: PageProps<"/accedi">["searchParams"] }) {
  const query = await searchParams;
  const { t } = await editorTranslator();
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const next = one(query.next) || "/app";
  const team = one(query.team);
  const invite = one(query.invito);

  let teamInfo: { organization: string; email: string } | null = null;
  if (team) {
    const supabase = await createSessionClient();
    const { data } = await supabase.rpc("get_org_invitation", { p_token: team });
    teamInfo = (data as { organization: string; email: string } | null) ?? null;
  }

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("auth.title")}</h1>
      {teamInfo ? (
        <p className="ed-message">{t("auth.teamInvite", { organization: teamInfo.organization, email: teamInfo.email })}</p>
      ) : (
        <p className="text-muted">{t("auth.intro")}</p>
      )}
      <AuthForm
        next={next}
        team={teamInfo ? team : ""}
        presetEmail={teamInfo?.email ?? ""}
        presetInvite={invite.toUpperCase()}
        labels={{
          email: t("auth.email"),
          sendCode: t("auth.sendCode"),
          sending: t("auth.sending"),
          newHere: t("auth.newHere"),
          inviteCode: t("auth.inviteCode"),
          inviteHint: t("auth.inviteHint"),
          code: t("auth.code"),
          verify: t("auth.verify"),
          verifying: t("auth.verifying"),
          otherEmail: t("auth.otherEmail"),
          haveCode: t("auth.haveCode"),
          codeSent: t.raw("auth.codeSent") as string,
        }}
      />
    </div>
  );
}
