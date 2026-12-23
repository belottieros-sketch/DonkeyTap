import { normalizeGiftCode } from "@/lib/partners";

/* Modulo "Hai un codice regalo?" di /crea (T6): porta a /riscatta/{codice}. */
export function GET(request: Request) {
  const url = new URL(request.url);
  const code = normalizeGiftCode(url.searchParams.get("codice") ?? "");
  return Response.redirect(new URL(code.length >= 4 ? `/riscatta/${code}` : "/crea", url), 303);
}
