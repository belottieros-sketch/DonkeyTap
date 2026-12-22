import { redirect } from "next/navigation";

/* Modulo "Hai un codice regalo?" di /crea: porta a /riscatta/{codice}. */
export default async function Page({ searchParams }: PageProps<"/riscatta">) {
  const query = await searchParams;
  const raw = String(Array.isArray(query.codice) ? query.codice[0] : (query.codice ?? ""));
  const code = raw.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
  redirect(code.length >= 4 ? `/riscatta/${code}` : "/crea");
}
