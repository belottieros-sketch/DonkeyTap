// Legge URL e chiavi del Supabase locale dalla CLI, senza salvarli in file del repository.
export function readLocalSupabase(execFileSync) {
  let raw;
  try {
    raw = execFileSync("npx", ["supabase", "status", "-o", "json"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    throw new Error(
      "Supabase locale non raggiungibile. Avvialo con `npm run db:start` (serve Docker).",
    );
  }
  const start = raw.indexOf("{");
  const status = JSON.parse(raw.slice(start));
  for (const key of ["API_URL", "PUBLISHABLE_KEY", "SECRET_KEY"]) {
    if (!status[key]) throw new Error(`La CLI Supabase non ha restituito ${key}.`);
  }
  return status;
}
