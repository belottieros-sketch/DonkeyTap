"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";

import { editorTranslator, requireProfile } from "@/lib/editor/context";
import { importItemsSchema, linktreeUrl, parseLinktreeHtml, serviceHosts, type ImportItem } from "@/lib/editor/linktree";

/**
 * Importa da Linktree (T7, L12): il server legge solo la pagina pubblica
 * linktr.ee indicata, propone le icone, poi salva quelle confermate dopo
 * averle ricontrollate. Limite: 20 letture all'ora per utente.
 */

export type ImportPreview = { error?: string; title?: string; items?: ImportItem[]; truncated?: boolean } | null;

const MAX_BYTES = 3_000_000;

export async function previewImport(profileId: string, _prev: ImportPreview, form: FormData): Promise<ImportPreview> {
  const { t } = await editorTranslator();
  const { supabase } = await requireProfile(profileId, `/app/p/${profileId}/importa`);
  const url = linktreeUrl(String(form.get("url") ?? ""));
  if (!url) return { error: t("editor.import.errUrl") };
  const { data: allowed } = await supabase.rpc("note_import_attempt");
  if (allowed !== true) return { error: t("editor.import.errLimit") };

  let html = "";
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; DonkeyTapImport/1.0)", accept: "text/html" },
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok || !/^https:\/\/(www\.)?linktr\.ee\//.test(res.url || url)) return { error: t("editor.import.errFetch") };
    html = await res.text();
    if (html.length > MAX_BYTES) return { error: t("editor.import.errFetch") };
  } catch {
    return { error: t("editor.import.errFetch") };
  }

  const { data: services } = await supabase.from("link_services").select("key, url_template").eq("active", true);
  const parsed = parseLinktreeHtml(html, serviceHosts((services ?? []).map((s) => ({ key: s.key, urlTemplate: s.url_template }))));
  if (!parsed) return { error: t("editor.import.errFetch") };
  if (!parsed.items.length) return { error: t("editor.import.errEmpty") };
  return { title: parsed.title, items: parsed.items, truncated: parsed.truncated };
}

export async function confirmImport(profileId: string, _prev: ImportPreview, form: FormData): Promise<ImportPreview> {
  const { t } = await editorTranslator();
  const { supabase, profile } = await requireProfile(profileId, `/app/p/${profileId}/importa`);
  let all: unknown;
  try {
    all = JSON.parse(String(form.get("items") ?? "[]"));
  } catch {
    return { error: t("editor.errorGeneric") };
  }
  const picks = new Set(form.getAll("pick").map(String));
  const chosen = Array.isArray(all) ? all.filter((_, index) => picks.has(String(index))) : [];
  if (!chosen.length) return { error: t("editor.import.errNone") };
  const checked = importItemsSchema.safeParse(chosen);
  if (!checked.success) return { error: t("editor.errorGeneric") };

  const lang = profile.defaultLanguage;
  const { data: last } = await supabase
    .from("tiles")
    .select("position")
    .eq("screen_id", profile.screenId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  let position = last?.position ?? 0;
  const row = (item: Exclude<ImportItem, { kind: "folder" }>, parent: string | null, pos: number) => ({
    screen_id: profile.screenId,
    type: item.kind,
    service: item.kind === "embed" ? item.provider : item.service,
    icon: item.kind === "embed" ? "camera" : "globe",
    label: { [lang]: item.label },
    config: item.kind === "embed" ? { provider: item.provider, url: item.url } : { url: item.url },
    content_warning: item.warning,
    parent_id: parent,
    position: pos,
  });

  for (const item of checked.data as ImportItem[]) {
    position += 10;
    if (item.kind === "folder") {
      const { data: folder, error } = await supabase
        .from("tiles")
        .insert({ screen_id: profile.screenId, type: "folder", icon: "folder", label: { [lang]: item.label }, config: {}, position })
        .select("id")
        .single();
      if (error || !folder) return { error: t("editor.errorGeneric") };
      const { error: childError } = await supabase.from("tiles").insert(item.children.map((child, i) => row(child as Exclude<ImportItem, { kind: "folder" }>, folder.id, i + 1)));
      if (childError) return { error: t("editor.errorGeneric") };
    } else {
      const { error } = await supabase.from("tiles").insert(row(item, null, position));
      if (error) return { error: t("editor.errorGeneric") };
    }
  }
  updateTag(`profile:${profile.slug}`);
  redirect(`/app/p/${profile.id}/icone`);
}
