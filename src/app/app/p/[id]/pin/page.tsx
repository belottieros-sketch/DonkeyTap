import Link from "next/link";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { editorTranslator, requireProfile, textIn } from "@/lib/editor/context";

import { savePin } from "../../../actions";
import { LoadingBlock } from "../../../loading-block";

/*
 * PIN della casa (C4): facoltativo, 4-6 cifre. Con il PIN la pagina pubblica
 * mostra tutto tranne la password del Wi-Fi e i blocchi Codice, che l'ospite
 * vede dopo averlo scritto. Il PIN non si rilegge: si cambia o si toglie.
 */

export default function Page({ params }: PageProps<"/app/p/[id]/pin">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Pin params={params} />
    </Suspense>
  );
}

async function Pin({ params }: { params: PageProps<"/app/p/[id]/pin">["params"] }) {
  const { id } = await params;
  const [{ supabase, profile }, { t }] = await Promise.all([requireProfile(id, `/app/p/${id}/pin`), editorTranslator()]);
  const { data: hasPin } = await supabase.rpc("profile_has_pin", { p_profile: profile.id });

  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, profile.defaultLanguage)}
      </Link>
      <h1 className="text-2xl font-bold">{t("editor.pin.title")}</h1>
      <p className="text-muted">{t("editor.pin.intro")}</p>

      <section className="ed-card flex flex-col gap-3">
        <p className="font-semibold" data-testid="pin-status" data-active={hasPin === true}>
          {hasPin ? t("editor.pin.active") : t("editor.pin.none")}
        </p>
        <ActionForm
          action={savePin.bind(null, profile.id)}
          submitLabel={hasPin ? t("editor.pin.change") : t("editor.pin.set")}
          pendingLabel={t("editor.saving")}
          testId="pin-form"
        >
          <label className="ed-field">
            {t("editor.pin.label")}
            <span className="ed-hint">{t("editor.pin.hint")}</span>
            <input
              className="ed-input font-mono tracking-widest"
              name="pin"
              inputMode="numeric"
              autoComplete="off"
              pattern="[0-9]{4,6}"
              minLength={4}
              maxLength={6}
              required
              data-testid="pin-field"
            />
          </label>
        </ActionForm>
      </section>

      {hasPin ? (
        <section className="ed-card">
          <ActionForm
            action={savePin.bind(null, profile.id)}
            submitLabel={t("editor.pin.remove")}
            pendingLabel={t("editor.saving")}
            variant="danger"
            testId="pin-remove"
          >
            <input type="hidden" name="remove" value="1" />
            <p className="text-sm text-muted">{t("editor.pin.removeHint")}</p>
          </ActionForm>
        </section>
      ) : null}

      <p className="text-sm text-muted">{t("editor.pin.note")}</p>
    </div>
  );
}
