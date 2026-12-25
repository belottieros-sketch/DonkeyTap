import { z } from "zod";

import { detectEmbedProvider, type EmbedProvider } from "@/lib/tiles/embed";
import { isAllowedHttpsUrl } from "@/lib/tiles/links";

/**
 * Importa da Linktree (T7, L12): dalla pagina pubblica di un profilo
 * linktr.ee alle icone proposte. Il titolare le rivede e conferma; il server
 * ricontrolla ogni icona prima di salvarla. Logica pura, provata in tests/unit.
 */

export const MAX_IMPORT = 30;
const MAX_CHILDREN = 12;

export type ImportItem =
  | { kind: "link"; label: string; url: string; service: string | null; warning: "adult" | "sensitive" | null }
  | { kind: "embed"; label: string; url: string; provider: EmbedProvider; warning: "adult" | "sensitive" | null }
  | { kind: "folder"; label: string; children: ImportItem[] };

/** "linktr.ee/nome", "@nome" o l'indirizzo intero → indirizzo da leggere; null se non è Linktree. */
export function linktreeUrl(input: string): string | null {
  const value = input.trim();
  const bare = /^@?([A-Za-z0-9._-]{1,60})$/.exec(value);
  if (bare && !value.includes(".ee")) return `https://linktr.ee/${bare[1]}`;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
  if (!/^(www\.)?linktr\.ee$/i.test(url.hostname)) return null;
  const name = /^\/([A-Za-z0-9._-]{1,60})\/?$/.exec(url.pathname)?.[1];
  return name ? `https://linktr.ee/${name}` : null;
}

/** Servizio con il logo (tabella link_services) dall'indirizzo: stesso dominio del suo modello. */
export function serviceHosts(services: { key: string; urlTemplate: string | null }[]): Map<string, string> {
  const hosts = new Map<string, string>();
  for (const s of services) {
    if (!s.urlTemplate) continue;
    try {
      hosts.set(new URL(s.urlTemplate.replace("{value}", "x")).hostname.replace(/^(www|m)\./, ""), s.key);
    } catch {
      // modello non valido: il servizio resta senza dominio
    }
  }
  return hosts;
}

const rawLink: z.ZodType<RawLink> = z.lazy(() =>
  z.object({
    title: z.string().nullish(),
    url: z.string().nullish(),
    type: z.string().nullish(),
    children: z.array(rawLink).nullish(),
    rules: z
      .object({ gate: z.object({ age: z.unknown().nullish(), sensitiveContent: z.object({ domain: z.string().nullish() }).partial().nullish() }).partial().nullish() })
      .partial()
      .nullish(),
  }),
);
type RawLink = {
  title?: string | null;
  url?: string | null;
  type?: string | null;
  children?: RawLink[] | null;
  rules?: { gate?: { age?: unknown; sensitiveContent?: { domain?: string | null } | null } | null } | null;
};
const rawSocial = z.object({ type: z.string().nullish(), url: z.string().nullish() });

function label(text: string | null | undefined, url: string): string {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (clean) return [...clean].slice(0, 40).join("");
  try {
    return new URL(url).hostname.replace(/^www\./, "").slice(0, 40);
  } catch {
    return "Link";
  }
}

function toItem(link: RawLink, hosts: Map<string, string>, pageWarning: "adult" | "sensitive" | null): ImportItem | null {
  const children = (link.children ?? [])
    .map((child) => toItem(child, hosts, pageWarning))
    .filter((child): child is Exclude<ImportItem, { kind: "folder" }> => child !== null && child.kind !== "folder")
    .slice(0, MAX_CHILDREN);
  if (children.length) return { kind: "folder", label: label(link.title, "https://linktr.ee"), children };

  const url = (link.url ?? "").trim();
  if (!isAllowedHttpsUrl(url)) return null;
  const gate = link.rules?.gate;
  const warning = gate?.age ? "adult" : gate?.sensitiveContent?.domain ? "sensitive" : pageWarning;
  // I tipi speciali di Linktree (video, musica, calendario) diventano un lettore nella pagina (L3).
  const provider = link.type && link.type !== "CLASSIC" ? detectEmbedProvider(url) : null;
  if (provider) return { kind: "embed", label: label(link.title, url), url, provider, warning };
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^(www|m)\./, "");
  } catch {
    return null;
  }
  return { kind: "link", label: label(link.title, url), url, service: hosts.get(host) ?? null, warning };
}

const count = (items: ImportItem[]) => items.reduce((n, i) => n + 1 + (i.kind === "folder" ? i.children.length : 0), 0);

/**
 * Legge la pagina: i dati stanno nel blocco `__NEXT_DATA__` (links, socialLinks).
 * Restituisce null se la pagina non è un profilo Linktree leggibile.
 */
export function parseLinktreeHtml(
  html: string,
  hosts: Map<string, string>,
): { title: string; items: ImportItem[]; truncated: boolean } | null {
  const match = /<script id="__NEXT_DATA__" type="application\/json"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!match) return null;
  let data: unknown;
  try {
    data = JSON.parse(match[1]!);
  } catch {
    return null;
  }
  const props = (data as { props?: { pageProps?: Record<string, unknown> } }).props?.pageProps;
  if (!props || !Array.isArray(props.links)) return null;
  const account = (props.account ?? {}) as { contentWarning?: unknown };
  const pageWarning = account.contentWarning === "ADULT" || account.contentWarning === "AGE" ? "adult" : account.contentWarning ? "sensitive" : null;

  const items: ImportItem[] = [];
  for (const raw of props.links) {
    const parsed = rawLink.safeParse(raw);
    const item = parsed.success ? toItem(parsed.data, hosts, pageWarning) : null;
    if (item) items.push(item);
  }
  // Le icone social in fondo alla pagina Linktree, se non già presenti.
  const seen = new Set(items.flatMap((i) => (i.kind === "folder" ? i.children : [i])).map((i) => ("url" in i ? i.url : "")));
  for (const raw of Array.isArray(props.socialLinks) ? props.socialLinks : []) {
    const parsed = rawSocial.safeParse(raw);
    if (!parsed.success || !parsed.data.url || seen.has(parsed.data.url)) continue;
    const name = (parsed.data.type ?? "").toLowerCase().replace(/_/g, " ");
    const item = toItem({ title: name ? name[0]!.toUpperCase() + name.slice(1) : null, url: parsed.data.url, type: "CLASSIC" }, hosts, pageWarning);
    if (item) items.push(item);
  }

  const kept: ImportItem[] = [];
  for (const item of items) {
    if (count([...kept, item]) > MAX_IMPORT) break;
    kept.push(item);
  }
  const title = typeof props.pageTitle === "string" ? props.pageTitle : typeof props.username === "string" ? props.username : "";
  return { title: title.slice(0, 80), items: kept, truncated: kept.length < items.length };
}

/** Schema per ricontrollare sul server le icone scelte (arrivano dal browser). */
const warningSchema = z.enum(["adult", "sensitive"]).nullable();
const leaf = z.union([
  z.object({ kind: z.literal("link"), label: z.string().min(1).max(40), url: z.string().refine(isAllowedHttpsUrl), service: z.string().max(40).nullable(), warning: warningSchema }).strict(),
  z.object({ kind: z.literal("embed"), label: z.string().min(1).max(40), url: z.string(), provider: z.string(), warning: warningSchema })
    .strict()
    .refine((e) => detectEmbedProvider(e.url) === e.provider),
]);
export const importItemsSchema = z
  .array(z.union([leaf, z.object({ kind: z.literal("folder"), label: z.string().min(1).max(40), children: z.array(leaf).min(1).max(MAX_CHILDREN) }).strict()]))
  .max(MAX_IMPORT)
  .refine((items) => count(items as ImportItem[]) <= MAX_IMPORT);
