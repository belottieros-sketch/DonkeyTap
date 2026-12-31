"use server";

import { refresh as refreshRoute, updateTag } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import type { ActionState } from "@/components/editor/action-form";
import { INVITE_COOKIE, REF_COOKIE } from "@/lib/editor/constants";
import { editorTranslator, requireProfile, requireUser } from "@/lib/editor/context";
import { linktreeUrl } from "@/lib/editor/linktree";
import { tileEditorContext } from "@/lib/editor/tile-context";
import { reorderSiblings, tileOptionsFromForm } from "@/lib/editor/tile-options";
import {
  isTileKind,
  isValidSlug,
  mergeLocalized,
  mergeTileConfig,
  tileFromForm,
  type ServiceOption,
} from "@/lib/editor/tiles";
import { EDITOR_LOCALE_COOKIE, isLocale } from "@/lib/i18n/config";
import { clientNetwork, readPendingSignup, SIGNUP_COOKIE, slugVariant, verifyTurnstile } from "@/lib/signup";
import { readOrigin } from "@/lib/site/origin";

/*
 * Azioni dell'editor (T2). Ogni azione usa il client con la sessione
 * dell'utente: se l'account non ha il permesso, le regole RLS del database
 * rifiutano la modifica. Dopo ogni salvataggio la pagina pubblica si
 * aggiorna subito (updateTag sul tag del profilo).
 */

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

function refresh(...slugs: (string | null | undefined)[]) {
  for (const slug of slugs) if (slug) updateTag(`profile:${slug}`);
}

function failed(message: string, detail?: string): ActionState {
  if (detail) console.error("Editor:", detail);
  return { error: message };
}

// ---------------------------------------------------------------------------
// Prima organizzazione (invito + contratto, C3)
// ---------------------------------------------------------------------------

export async function startOrganization(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase } = await requireUser("/app/benvenuto");
  const name = text(form, "name");
  if (name.length < 1 || name.length > 120) return { error: t("editor.welcome.errorName") };
  if (form.get("contract") !== "on") return { error: t("editor.welcome.errorContract") };

  const cookieStore = await cookies();
  const pending = form.get("open") === "1" ? readPendingSignup(cookieStore.get(SIGNUP_COOKIE)?.value) : null;
  if (form.get("open") === "1" && !pending) return { error: t("editor.welcome.errorExpired") };
  if (pending && !(await verifyTurnstile(text(form, "turnstile"), clientNetwork(await headers())))) {
    return { error: t("create.errorRobot") };
  }
  const { data: version } = await supabase.rpc("current_legal_version", { p_key: "owner_contract" });
  const { data, error } = await supabase.rpc("start_organization", {
    p_invite: pending ? "" : text(form, "invite"),
    p_name: name,
    p_contract_version: version,
    // Partner del link /crea?ref=… (T6): attribuzione "link" se l'invito è un altro.
    p_ref: cookieStore.get(REF_COOKIE)?.value,
    // Registrazione libera: il database controlla interruttore e limiti per rete.
    p_open: Boolean(pending),
    p_client: pending ? clientNetwork(await headers()) : undefined,
  });
  if (error) {
    if (/Troppi tentativi/.test(error.message) || error.code === "P0429") return { error: t("editor.welcome.errorTooMany") };
    if (error.code === "DT001") return { error: t("editor.welcome.errorClosed") };
    if (error.code === "DT002") return { error: t("editor.welcome.errorOpenTwice") };
    return failed(t("auth.errorGeneric"), error.message);
  }
  if (!data) return { error: t("auth.errorInvite") };
  cookieStore.delete({ name: INVITE_COOKIE, path: "/app" });
  cookieStore.delete({ name: REF_COOKIE, path: "/" });
  // Statistiche del sito (fase 5): provenienza della registrazione, contata una volta.
  const origin = readOrigin(pending?.src, pending?.cmp);
  const counted = await supabase.rpc("set_organization_origin", { p_org: data, p_source: origin.source, p_campaign: origin.campaign });
  if (counted.error) console.error("Provenienza non salvata:", counted.error.message);
  if (!pending) redirect("/app/nuova");

  // La pagina scelta in /crea: se nel frattempo l'indirizzo è stato preso, nome-2, nome-3…
  cookieStore.delete({ name: SIGNUP_COOKIE, path: "/" });
  // L'editor parla la lingua scelta in /crea, finché il titolare non la cambia.
  if (!cookieStore.get(EDITOR_LOCALE_COOKIE)) {
    cookieStore.set(EDITOR_LOCALE_COOKIE, pending.lang, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  }
  for (let n = 1; n <= 9; n++) {
    const slug = n === 1 ? pending.slug : slugVariant(pending.slug, n);
    const { data: free } = await supabase.rpc("slug_available", { p_slug: slug });
    if (free !== true) continue;
    const created = await supabase.rpc("create_profile", {
      p_org: data,
      p_template: pending.template,
      p_name: pending.name,
      p_slug: slug,
      p_language: pending.lang,
    });
    if (created.data) redirect(afterCreate(created.data, pending.linktree ?? null));
    if (created.error?.code !== "23505") break;
  }
  redirect("/app/nuova");
}

// ---------------------------------------------------------------------------
// Pagine (profili)
// ---------------------------------------------------------------------------

export async function createProfile(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase } = await requireUser("/app/nuova");
  const name = text(form, "name");
  const slug = text(form, "slug").toLowerCase();
  const language = text(form, "language");
  if (name.length < 1 || name.length > 80) return { error: t("editor.newPageForm.errorName") };
  if (!isValidSlug(slug)) return { error: t("editor.newPageForm.slugInvalid") };
  const { data: free } = await supabase.rpc("slug_available", { p_slug: slug });
  if (free !== true) return { error: t("editor.newPageForm.slugTaken") };
  const rawLinktree = text(form, "linktree");
  const linktree = rawLinktree ? linktreeUrl(rawLinktree) : null;
  if (rawLinktree && !linktree) return { error: t("create.errorLinktree") };

  const { data, error } = await supabase.rpc("create_profile", {
    p_org: text(form, "organization"),
    p_template: text(form, "template"),
    p_name: name,
    p_slug: slug,
    p_language: isLocale(language) ? language : "es",
  });
  if (error || !data) {
    if (error?.code === "23505") return { error: t("editor.newPageForm.slugTaken") };
    if (error?.code === "DT003") return { error: t("editor.newPageForm.limit") };
    return failed(t("editor.errorGeneric"), error?.message);
  }
  // Provincia per gli agenti territoriali (docs/PIANO-TERRITORI.md): facoltativa.
  const territory = text(form, "territory");
  if (UUID.test(territory)) await supabase.from("profiles").update({ territory_id: territory }).eq("id", data);
  redirect(afterCreate(data, linktree));
}

const UUID = /^[0-9a-f-]{36}$/;

/** Dopo la creazione: l'editor, oppure subito l'importazione da Linktree già compilata (T7, L12). */
function afterCreate(profileId: string, linktree: string | null): string {
  return linktree ? `/app/p/${profileId}/importa?da=${encodeURIComponent(linktree)}` : `/app/p/${profileId}`;
}

export async function saveDetails(profileId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}/dati`);
  const lang = profile.defaultLanguage;
  const name = text(form, "name");
  const tagline = text(form, "tagline");
  const slug = text(form, "slug").toLowerCase();
  const showcase = text(form, "showcase");
  if (name.length < 1 || name.length > 80) return { error: t("editor.newPageForm.errorName") };
  if (tagline.length > 140) return { error: t("editor.details.errorTagline") };
  if (!isValidSlug(slug)) return { error: t("editor.newPageForm.slugInvalid") };
  if (slug !== profile.slug) {
    const { data: free } = await supabase.rpc("slug_available", { p_slug: slug });
    if (free !== true) return { error: t("editor.newPageForm.slugTaken") };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      name: mergeLocalized(profile.name, lang, name),
      tagline: mergeLocalized(profile.tagline, lang, tagline),
      slug,
      showcase_profile_id: showcase && showcase !== profile.id ? showcase : null,
      territory_id: UUID.test(text(form, "territory")) ? text(form, "territory") : null,
    })
    .eq("id", profile.id);
  if (error) {
    if (error.code === "23505") return { error: t("editor.newPageForm.slugTaken") };
    return failed(t("editor.errorGeneric"), error.message);
  }
  refresh(profile.slug, slug);
  return { ok: t("editor.saved") };
}

/** Dopo il caricamento dal browser nello Storage: salva il percorso del logo. */
export async function setLogo(profileId: string, path: string | null): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}/dati`);
  if (path !== null && !new RegExp(`^${profile.id}/logo-[a-z0-9]{6,20}\\.(webp|png|jpg)$`).test(path)) {
    return { error: t("editor.details.logoError") };
  }
  const { error } = await supabase.from("profiles").update({ logo_path: path }).eq("id", profile.id);
  if (error) return failed(t("editor.details.logoError"), error.message);
  if (profile.logoPath && profile.logoPath !== path) {
    await supabase.storage.from("logos").remove([profile.logoPath]);
  }
  refresh(profile.slug);
  return { ok: t("editor.details.logoSaved") };
}

export async function setStatus(profileId: string, status: "draft" | "published") {
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}`);
  if (profile.status === "suspended") return;
  await supabase.from("profiles").update({ status }).eq("id", profile.id);
  refresh(profile.slug);
}

/** Cambio del tipo di pagina (docs/PIANO-TIPO.md): solo il titolare, le icone restano. */
export async function changeTemplate(profileId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}/tipo`);
  if (profile.role !== "owner") return { error: t("editor.kind.ownerOnly") };
  const template = String(form.get("template") ?? "");
  if (!/^[a-z_]{2,40}$/.test(template)) return { error: t("editor.errorGeneric") };
  const { error } = await supabase.rpc("change_profile_template", { p_profile: profile.id, p_template: template });
  if (error) return failed(t("editor.errorGeneric"), error.message);
  refresh(profile.slug);
  return { ok: t("editor.kind.saved") };
}

export async function deleteProfile(profileId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}`);
  if (form.get("confirm") !== "on") return { error: t("editor.hub.errorConfirm") };
  const { data, error } = await supabase.from("profiles").delete().eq("id", profile.id).select("id");
  if (error || !data?.length) return failed(t("editor.errorGeneric"), error?.message);
  if (profile.logoPath) await supabase.storage.from("logos").remove([profile.logoPath]);
  refresh(profile.slug);
  redirect("/app");
}

/**
 * PIN della casa (C4): protegge password del Wi-Fi e codici. Si salva solo
 * cifrato (public.set_profile_pin); "remove" lo toglie.
 */
export async function savePin(profileId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}/pin`);
  const remove = form.get("remove") === "1";
  const pin = remove ? "" : text(form, "pin");
  if (!remove && !/^\d{4,6}$/.test(pin)) return { error: t("editor.pin.errorFormat") };
  const { error } = await supabase.rpc("set_profile_pin", { p_profile: profile.id, p_pin: pin });
  if (error) return failed(t("editor.errorGeneric"), error.message);
  refresh(profile.slug);
  refreshRoute();
  return { ok: t(remove ? "editor.pin.removed" : "editor.pin.saved") };
}

export async function saveLook(profileId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}/aspetto`);
  const { error } = await supabase
    .from("profiles")
    .update({
      background: text(form, "background") || null,
      theme: text(form, "theme") || profile.theme,
      bar_save: form.get("bar_save") === "on",
      bar_share: form.get("bar_share") === "on",
      content_warning: ["adult", "sensitive"].includes(text(form, "content_warning")) ? text(form, "content_warning") : null,
    })
    .eq("id", profile.id);
  if (error) {
    if (/barra in basso/i.test(error.message)) return { error: t("editor.tiles.errBarFull") };
    return failed(t("editor.errorGeneric"), error.message);
  }
  refresh(profile.slug);
  return { ok: t("editor.saved") };
}

// ---------------------------------------------------------------------------
// Icone
// ---------------------------------------------------------------------------

export async function saveTile(
  profileId: string,
  tileId: string | null,
  kind: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}/icone`);
  if (!isTileKind(kind)) return { error: t("editor.errorGeneric") };

  let services: ServiceOption[] = [];
  if (kind === "service") {
    const { data } = await supabase.from("link_services").select("key, name, url_template").eq("active", true);
    services = (data ?? []).map((s) => ({ key: s.key, name: s.name, urlTemplate: s.url_template }));
  }
  const result = tileFromForm(kind, form, profile.defaultLanguage, services);
  if (!result.ok) return { error: t(`editor.tiles.${result.error}` as "editor.tiles.errLabel") };
  const draft = result.tile;
  // Opzioni T7: cartella (L1), evidenza (L2), avviso e codice (L4), date (L5).
  const ctx = await tileEditorContext(supabase, profile);
  const parsed = tileOptionsFromForm(form, {
    type: draft.type,
    folders: ctx.folders.filter((f) => f.id !== tileId).map((f) => f.id),
    timeZone: ctx.timeZone,
    scheduling: ctx.scheduling,
  });
  if (!parsed.ok) return { error: t(`editor.tiles.${parsed.error}`) };
  const opts = parsed.options;
  const extra = {
    parent_id: opts.parentId,
    highlight: opts.highlight,
    content_warning: opts.warning,
    in_action_bar: draft.inActionBar && !opts.parentId,
    ...(opts.showFrom !== undefined ? { show_from: opts.showFrom, show_until: opts.showUntil ?? null } : {}),
  };

  let error;
  let createdId: string | null = null;
  if (tileId) {
    const { data: previous } = await supabase
      .from("tiles")
      .select("label, config")
      .eq("id", tileId)
      .eq("screen_id", profile.screenId)
      .maybeSingle();
    if (!previous) return { error: t("editor.errorGeneric") };
    ({ error } = await supabase
      .from("tiles")
      .update({
        type: draft.type,
        service: draft.service,
        icon: draft.icon,
        label: mergeLocalized(previous.label, profile.defaultLanguage, draft.label),
        config: mergeTileConfig(draft, previous.config, profile.defaultLanguage),
        ...extra,
      })
      .eq("id", tileId));
  } else {
    const { data: last } = await supabase
      .from("tiles")
      .select("position")
      .eq("screen_id", profile.screenId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    let created;
    ({ data: created, error } = await supabase.from("tiles").insert({
      screen_id: profile.screenId,
      type: draft.type,
      service: draft.service,
      icon: draft.icon,
      label: { [profile.defaultLanguage]: draft.label },
      config: draft.config,
      position: (last?.position ?? 0) + 10,
      ...extra,
    }).select("id").single());
    createdId = created?.id ?? null;
  }
  if (!error && opts.pin !== undefined && (tileId ?? createdId)) {
    ({ error } = await supabase.rpc("set_tile_pin", { p_tile: (tileId ?? createdId)!, p_pin: opts.pin }));
  }
  if (error) {
    const known = tileErrorMessage(t, error.message);
    return known ? { error: known } : failed(t("editor.errorGeneric"), error.message);
  }
  refresh(profile.slug);
  // Un menù nuovo (T4) si riempie subito: dal foglio o piatto per piatto.
  if (draft.type === "menu" && createdId) redirect(`/app/p/${profile.id}/menu/${createdId}`);
  // Una scheda nuova (T5) prosegue con i blocchi: contatti, orari, calendario…
  if (draft.type === "panel" && createdId) redirect(`/app/p/${profile.id}/scheda/${createdId}`);
  // Un modulo nuovo prosegue con le sue domande e l'email di avviso.
  if (draft.type === "form" && createdId) redirect(`/app/p/${profile.id}/modulo/${createdId}`);
  redirect(`/app/p/${profile.id}/icone`);
}

/** Errori del database sulle icone (T2, T7) in parole per il titolare. */
function tileErrorMessage(t: Awaited<ReturnType<typeof editorTranslator>>["t"], message: string): string | null {
  if (/barra in basso/i.test(message) && /codice/i.test(message)) return t("editor.tiles.errPinBar");
  if (/barra in basso/i.test(message)) return t("editor.tiles.errBarFull");
  if (/12 icone/.test(message)) return t("editor.tiles.errFolderFull");
  if (/2 icone in evidenza/.test(message)) return t("editor.tiles.errHighlightFull");
  if (/contiene ancora/.test(message)) return t("editor.tiles.errFolderType");
  if (/cartella/i.test(message)) return t("editor.tiles.errFolder");
  if (/tiles_child_plain/.test(message)) return t("editor.tiles.errHighlight");
  if (/tiles_show_range/.test(message)) return t("editor.tiles.errSchedule");
  if (/codice ha/i.test(message)) return t("editor.tiles.errPin");
  return null;
}

async function screenTiles(profileId: string) {
  const ctx = await requireProfile(profileId, `/app/p/${profileId}/icone`);
  const { data } = await ctx.supabase
    .from("tiles")
    .select("id, position, visible, parent_id")
    .eq("screen_id", ctx.profile.screenId)
    .order("position")
    .order("created_at");
  return { ...ctx, tiles: data ?? [] };
}

export async function moveTile(profileId: string, tileId: string, direction: "up" | "down") {
  const { supabase, profile, tiles } = await screenTiles(profileId);
  // T7 (L1): si sposta tra le icone dello stesso livello (schermata o cartella).
  const ordered = reorderSiblings(tiles, tileId, direction);
  await Promise.all(
    ordered.map((tile, index) =>
      tile.position === (index + 1) * 10
        ? null
        : supabase.from("tiles").update({ position: (index + 1) * 10 }).eq("id", tile.id),
    ),
  );
  refresh(profile.slug);
}

export async function toggleTile(profileId: string, tileId: string) {
  const { supabase, profile, tiles } = await screenTiles(profileId);
  const tile = tiles.find((candidate) => candidate.id === tileId);
  if (!tile) return;
  await supabase.from("tiles").update({ visible: !tile.visible }).eq("id", tileId);
  refresh(profile.slug);
}

export async function deleteTile(profileId: string, tileId: string) {
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}/icone`);
  await supabase.from("tiles").delete().eq("id", tileId).eq("screen_id", profile.screenId);
  refresh(profile.slug);
  redirect(`/app/p/${profile.id}/icone`);
}

// ---------------------------------------------------------------------------
// Organizzazione e collaboratori
// ---------------------------------------------------------------------------

export async function saveOrganization(orgId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase } = await requireUser("/app/organizzazione");
  const name = text(form, "name");
  if (name.length < 1 || name.length > 120) return { error: t("editor.welcome.errorName") };
  const { data, error } = await supabase
    .from("organizations")
    .update({
      name,
      country: text(form, "country").toUpperCase(),
      timezone: text(form, "timezone"),
      currency: text(form, "currency").toUpperCase(),
    })
    .eq("id", orgId)
    .select("id");
  if (error) return failed(t("editor.org.errorOrg"), error.message);
  if (!data?.length) return { error: t("editor.org.onlyOwner") };
  return { ok: t("editor.saved") };
}

export type InviteState = (ActionState & { link?: string; email?: string }) | null;

export async function inviteMember(orgId: string, _prev: InviteState, form: FormData): Promise<InviteState> {
  const { t } = await editorTranslator();
  const { supabase } = await requireUser("/app/organizzazione");
  const email = text(form, "email").toLowerCase();
  if (!/^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$/.test(email)) return { error: t("auth.errorEmail") };
  const { data, error } = await supabase.rpc("create_org_invitation", { p_org: orgId, p_email: email });
  if (error || !data) return failed(t("editor.org.onlyOwner"), error?.message);
  return { link: `/app/invito/${data}`, email };
}

export async function withdrawInvitation(orgId: string, invitationId: string) {
  const { supabase } = await requireUser("/app/organizzazione");
  await supabase.from("organization_invitations").delete().eq("id", invitationId).eq("organization_id", orgId);
}

export async function removeMember(orgId: string, userId: string) {
  const { supabase } = await requireUser("/app/organizzazione");
  await supabase.from("organization_members").delete().eq("organization_id", orgId).eq("user_id", userId);
}

export async function acceptInvitation(token: string) {
  const { supabase } = await requireUser(`/app/invito/${token}`);
  const { error } = await supabase.rpc("accept_org_invitation", { p_token: token });
  if (!error) redirect("/app");
}

export async function setUiLanguage(form: FormData) {
  const locale = text(form, "locale");
  if (!isLocale(locale)) return;
  const { supabase, user } = await requireUser("/app/organizzazione");
  (await cookies()).set(EDITOR_LOCALE_COOKIE, locale, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  await supabase.from("user_settings").update({ ui_language: locale }).eq("user_id", user.id);
}

// ---------------------------------------------------------------------------
// Amministrazione: codici d'invito
// ---------------------------------------------------------------------------

export type CodeState = (ActionState & { code?: string }) | null;

export async function createInviteCode(_prev: CodeState, form: FormData): Promise<CodeState> {
  const { t } = await editorTranslator();
  const { supabase } = await requireUser("/app/admin");
  const uses = Number(text(form, "uses") || "1");
  const days = text(form, "days");
  const expires = days ? new Date(Date.now() + Number(days) * 86_400_000).toISOString() : null;
  if (!Number.isInteger(uses) || uses < 1 || uses > 1000 || (days && !(Number(days) > 0))) {
    return { error: t("editor.errorGeneric") };
  }
  const { data, error } = await supabase.rpc("create_invite_code", {
    p_note: text(form, "note").slice(0, 200) || null,
    p_max_uses: uses,
    p_expires_at: expires,
  });
  if (error || !data) return failed(t("editor.errorGeneric"), error?.message);
  return { code: data as string };
}

// ---------------------------------------------------------------------------
// QR permanenti (T3): il codice non cambia mai, cambia solo dove porta
// ---------------------------------------------------------------------------

/** Destinazione dal modulo: vuoto = schermata, altrimenti una scheda (panel o Wi-Fi). */
function qrTarget(form: FormData): string | null {
  const tile = text(form, "tile");
  return /^[0-9a-f-]{36}$/.test(tile) ? tile : null;
}

export async function createQr(profileId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}/qr`);
  const name = text(form, "name");
  if (name.length < 1 || name.length > 60) return { error: t("editor.qr.errorName") };
  const { error } = await supabase.from("qr_codes").insert({ profile_id: profile.id, name, tile_id: qrTarget(form) });
  if (error) return failed(t("editor.qr.errorSave"), error.message);
  refreshRoute();
  return { ok: t("editor.qr.created") };
}

export async function saveQr(profileId: string, qrId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const { t } = await editorTranslator();
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}/qr`);
  const change: { tile_id: string | null; name?: string } = { tile_id: qrTarget(form) };
  if (form.has("name")) {
    const name = text(form, "name");
    if (name.length < 1 || name.length > 60) return { error: t("editor.qr.errorName") };
    change.name = name;
  }
  const { data, error } = await supabase.from("qr_codes").update(change).eq("id", qrId).eq("profile_id", profile.id).select("id");
  if (error || !data?.length) return failed(t("editor.qr.errorSave"), error?.message);
  refreshRoute();
  return { ok: t("editor.saved") };
}

export async function toggleQr(profileId: string, qrId: string, active: boolean) {
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}/qr`);
  await supabase.from("qr_codes").update({ active }).eq("id", qrId).eq("profile_id", profile.id).eq("is_primary", false).eq("is_wifi", false);
  refreshRoute();
}
