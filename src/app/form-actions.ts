"use server";

import { headers } from "next/headers";

import { serverEnv } from "@/lib/env";
import { sendFormMail } from "@/lib/form-mail";
import { unseal } from "@/lib/form-seal";
import { isLocale, localized, type Locale } from "@/lib/i18n/config";
import { getTranslator } from "@/lib/i18n/translator";
import { getPublicScreen } from "@/lib/public-screen";
import { clientNetwork, verifyTurnstile } from "@/lib/signup";
import { createPublicClient } from "@/lib/supabase/public-client";
import { readAnswers, savedAnswersSchema, type AnswerError, type SavedAnswer } from "@/lib/tiles/form";

export type FormState = { done?: boolean; error?: string; fields?: Record<string, AnswerError> } | null;

/**
 * Icona Modulo: controlli (gli stessi del database), consenso, Turnstile,
 * submit_form (limiti e copia delle risposte), poi l'avviso al titolare e,
 * se chiesta, la copia al visitatore. La richiesta resta comunque nell'editor.
 */
export async function submitForm(slug: string, tileId: string, lang: string, _prev: FormState, form: FormData): Promise<FormState> {
  const locale: Locale = isLocale(lang) ? lang : "en";
  const t = await getTranslator(locale);
  const screen = await getPublicScreen(slug);
  const tile = screen.status === "ok" ? screen.tiles.find((x) => x.id === tileId) : undefined;
  if (screen.status !== "ok" || tile?.action.kind !== "form") return { error: t("screen.form.errGeneric") };

  const { answers, errors } = readAnswers(tile.action.form, (name) => String(form.get(name) ?? ""));
  if (form.get("consent") !== "on") errors.consent = "required";
  if (Object.keys(errors).length) return { fields: errors };

  const network = clientNetwork(await headers());
  if (!(await verifyTurnstile(String(form.get("turnstile") ?? ""), network))) {
    return { error: t("screen.form.errRobot") };
  }

  const { data, error } = await createPublicClient().rpc("submit_form", {
    p_slug: slug,
    p_tile: tileId,
    p_answers: answers,
    p_copy: form.get("copy") === "on",
    p_language: locale,
    p_client: network,
  });
  if (error) {
    if (error.code === "P0429") return { error: t("screen.form.errWait") };
    console.error("Modulo:", error.message);
    return { error: t("screen.form.errGeneric") };
  }

  const result = data as { profile_id: string; language: string; tile: string; answers: unknown; copy_to: string | null; notify: string | null };
  const saved = savedAnswersSchema.safeParse(result.answers);
  if (!saved.success) return { done: true };
  const pageLang: Locale = isLocale(result.language) ? result.language : locale;
  const pageName = (lang: Locale) => localized(screen.profile.name, lang, screen.profile.defaultLanguage)?.text ?? slug;
  const replyTo = saved.data.find((a) => a.type === "email")?.value;

  const owner = unseal(result.notify);
  if (owner) {
    const to = await getTranslator(pageLang);
    await sendFormMail({
      to: owner,
      replyTo,
      subject: to("screen.form.mail.ownerSubject", { form: result.tile, page: pageName(pageLang) }),
      text: [
        to("screen.form.mail.ownerIntro", { form: result.tile, page: pageName(pageLang) }),
        "",
        ...lines(saved.data, to("screen.form.yes")),
        "",
        replyTo ? to("screen.form.mail.ownerReply") : null,
        `${to("screen.form.mail.ownerLink")} ${serverEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/app/p/${result.profile_id}/richieste`,
      ]
        .filter((line) => line !== null)
        .join("\n"),
    });
  }

  if (result.copy_to) {
    await sendFormMail({
      to: result.copy_to,
      subject: t("screen.form.mail.copySubject", { page: pageName(locale) }),
      text: [
        t("screen.form.mail.copyIntro", { page: pageName(locale), form: result.tile }),
        "",
        ...lines(saved.data, t("screen.form.yes")),
        "",
        t("screen.form.mail.copyIgnore"),
      ].join("\n"),
    });
  }
  return { done: true };
}

function lines(answers: SavedAnswer[], yes: string): string[] {
  return answers.map((a) => `${a.label}: ${a.type === "checkbox" ? yes : a.value}`);
}
