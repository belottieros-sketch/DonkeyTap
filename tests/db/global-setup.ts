import { execFileSync } from "node:child_process";

import type { TestProject } from "vitest/node";

// Modulo JavaScript condiviso con scripts/env-local.mjs.
import { readLocalSupabase } from "../../scripts/supabase-status.mjs";

declare module "vitest" {
  export interface ProvidedContext {
    supabase: { url: string; publishableKey: string; secretKey: string };
  }
}

/** Legge URL e chiavi del Supabase locale dalla CLI: niente chiavi nei file. */
export default function setup(project: TestProject) {
  const status = readLocalSupabase(execFileSync) as Record<string, string>;
  project.provide("supabase", {
    url: status.API_URL,
    publishableKey: status.PUBLISHABLE_KEY,
    secretKey: status.SECRET_KEY,
  });
}
