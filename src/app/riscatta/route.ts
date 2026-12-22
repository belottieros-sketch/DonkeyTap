/* Modulo "Hai un codice regalo?" di /crea (T6): porta a /riscatta/{codice}. */
export function GET(request: Request) {
  const url = new URL(request.url);
  const code = (url.searchParams.get("codice") ?? "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
  return Response.redirect(new URL(code.length >= 4 ? `/riscatta/${code}` : "/crea", url), 303);
}
