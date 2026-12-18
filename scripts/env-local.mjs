// Scrive .env.local con le chiavi del Supabase LOCALE (`npm run db:start` prima).
// Le chiavi locali sono quelle dimostrative della CLI: mai chiavi di produzione.
// Uso: npm run env:local
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

import { readLocalSupabase } from "./supabase-status.mjs";

const status = readLocalSupabase(execFileSync);
const port = process.env.PORT ?? "3000";
const site = `http://localhost:${port}`;

const content = `# Generato da \`npm run env:local\` per il Supabase locale. Non va nel repository.
NEXT_PUBLIC_SUPABASE_URL=${status.API_URL}
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${status.PUBLISHABLE_KEY}
NEXT_PUBLIC_SITE_URL=${site}
QR_BASE_URL=${site}
`;

writeFileSync(new URL("../.env.local", import.meta.url), content);
console.log(".env.local scritto per il Supabase locale.");
