import { describe, expect, it } from "vitest";

import { importItemsSchema, linktreeUrl, parseLinktreeHtml, serviceHosts } from "@/lib/editor/linktree";

// T7 (L12): importa da Linktree. Pagina inventata con la struttura di linktr.ee.
const hosts = serviceHosts([
  { key: "instagram", urlTemplate: "https://www.instagram.com/{value}" },
  { key: "tiktok", urlTemplate: "https://www.tiktok.com/@{value}" },
  { key: "spotify", urlTemplate: null },
]);

function page(pageProps: Record<string, unknown>) {
  return `<html><body><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps } })}</script></body></html>`;
}

describe("linktreeUrl", () => {
  it("accetta il nome o l'indirizzo, solo di linktr.ee", () => {
    expect(linktreeUrl("linktr.ee/mara_viaggi")).toBe("https://linktr.ee/mara_viaggi");
    expect(linktreeUrl("https://www.linktr.ee/mara_viaggi/")).toBe("https://linktr.ee/mara_viaggi");
    expect(linktreeUrl("@mara_viaggi")).toBe("https://linktr.ee/mara_viaggi");
    expect(linktreeUrl("https://example.com/mara")).toBeNull();
    expect(linktreeUrl("https://linktr.ee/a/b")).toBeNull();
    expect(linktreeUrl("http://linktr.ee.evil.com/x")).toBeNull();
  });
});

describe("parseLinktreeHtml", () => {
  const html = page({
    pageTitle: "Mara Viaggi",
    account: { contentWarning: null },
    links: [
      { title: "Il mio blog", url: "https://example.com/blog", type: "CLASSIC" },
      { title: "Sezione", url: "", type: "HEADER" },
      { title: "Ultimo video", url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ", type: "YOUTUBE_VIDEO" },
      { title: "Video come link", url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ", type: "CLASSIC" },
      { title: "Solo adulti", url: "https://example.com/18", type: "CLASSIC", rules: { gate: { age: { min: 18 } } } },
      { title: "Pericoloso", url: "javascript:alert(1)", type: "CLASSIC" },
      {
        title: "Social",
        type: "COLLECTION",
        children: [
          { title: "Instagram", url: "https://instagram.com/mara", type: "CLASSIC" },
          { title: "", url: "https://example.org/x", type: "CLASSIC" },
        ],
      },
    ],
    socialLinks: [
      { type: "TIKTOK", url: "https://www.tiktok.com/@mara" },
      { type: "INSTAGRAM", url: "https://instagram.com/mara" },
    ],
  });

  it("propone link, lettori, cartelle e social; scarta intestazioni e link non ammessi", () => {
    const result = parseLinktreeHtml(html, hosts)!;
    expect(result.title).toBe("Mara Viaggi");
    expect(result.items).toEqual([
      { kind: "link", label: "Il mio blog", url: "https://example.com/blog", service: null, warning: null },
      { kind: "embed", label: "Ultimo video", url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ", provider: "youtube", warning: null },
      { kind: "link", label: "Video come link", url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ", service: null, warning: null },
      { kind: "link", label: "Solo adulti", url: "https://example.com/18", service: null, warning: "adult" },
      {
        kind: "folder",
        label: "Social",
        children: [
          { kind: "link", label: "Instagram", url: "https://instagram.com/mara", service: "instagram", warning: null },
          { kind: "link", label: "example.org", url: "https://example.org/x", service: null, warning: null },
        ],
      },
      { kind: "link", label: "Tiktok", url: "https://www.tiktok.com/@mara", service: "tiktok", warning: null },
    ]);
    expect(importItemsSchema.safeParse(result.items).success).toBe(true);
  });

  it("al massimo 30 icone; pagina non Linktree = null", () => {
    const many = page({ links: Array.from({ length: 40 }, (_, i) => ({ title: `L${i}`, url: `https://example.com/${i}`, type: "CLASSIC" })) });
    const result = parseLinktreeHtml(many, hosts)!;
    expect(result.items).toHaveLength(30);
    expect(result.truncated).toBe(true);
    expect(parseLinktreeHtml("<html>niente</html>", hosts)).toBeNull();
  });

  it("il server rifiuta icone modificate nel browser", () => {
    expect(importItemsSchema.safeParse([{ kind: "link", label: "x", url: "http://example.com", service: null, warning: null }]).success).toBe(false);
    expect(importItemsSchema.safeParse([{ kind: "embed", label: "x", url: "https://example.com", provider: "youtube", warning: null }]).success).toBe(false);
  });
});
