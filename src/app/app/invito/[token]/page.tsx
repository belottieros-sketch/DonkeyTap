import Link from "next/link";
import { Suspense } from "react";

import { editorTranslator } from "@/lib/editor/context";
import { createSessionClient } from "@/lib/supabase/server-client";

import { acceptInvitation } from "../../actions";
import { LoadingBlock } from "../../loading-block";

export default function Page({ params }: PageProps<"/app/invito/[token]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Invitation params={params} />
    </Suspense>
  );
}

async function Invitation({ params }: { params: PageProps<"/app/invito/[token]">["params"] }) {
  const { token } = await params;
  const { t } = await editorTranslator();
  const supabase = await createSessionClient();
  const [{ data: info }, { data: auth }] = await Promise.all([
    supabase.rpc("get_org_invitation", { p_token: token }),
    supabase.auth.getUser(),
  ]);
  const invite = info as { organization: string; email: string } | null;

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.invitation.title")}</h1>
      {!invite ? (
        <p className="ed-message" data-kind="error" data-testid="invitation-invalid">
          {t("editor.invitation.invalid")}
        </p>
      ) : (
        <section className="ed-card">
          <p>{t("editor.invitation.text", { organization: invite.organization })}</p>
          {!auth.user ? (
            <Link
              href={`/accedi?team=${encodeURIComponent(token)}&next=${encodeURIComponent(`/app/invito/${token}`)}`}
              className="ed-button"
              data-testid="invitation-login"
            >
              {t("editor.invitation.login", { email: invite.email })}
            </Link>
          ) : auth.user.email?.toLowerCase() !== invite.email ? (
            <p className="ed-message" data-kind="error">
              {t("editor.invitation.wrongEmail", { email: invite.email })}
            </p>
          ) : (
            <form action={acceptInvitation.bind(null, token)}>
              <button type="submit" className="ed-button w-full" data-testid="invitation-accept">
                {t("editor.invitation.accept")}
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
