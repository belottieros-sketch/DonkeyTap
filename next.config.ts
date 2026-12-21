import type { NextConfig } from "next";
import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
  PHASE_PRODUCTION_SERVER,
} from "next/constants";

import { serverEnv } from "./src/lib/env";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Font dei cartoncini (T3): letti dal disco dalla rotta dei download.
  outputFileTracingIncludes: {
    "/app/p/[id]/qr/[qr]/[file]": ["./assets/fonts/*.ttf"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default function config(phase: string): NextConfig {
  // Se manca una variabile d'ambiente, avvio e build si fermano subito con un
  // messaggio chiaro (vedi src/lib/env.ts e .env.example). Non serve quando
  // si generano solo i tipi delle rotte (`npm run typecheck`).
  const checkedPhases = [
    PHASE_DEVELOPMENT_SERVER,
    PHASE_PRODUCTION_BUILD,
    PHASE_PRODUCTION_SERVER,
  ];
  if (process.env.DONKEYTAP_SKIP_ENV_CHECK !== "1" && checkedPhases.includes(phase)) {
    serverEnv();
  }
  return nextConfig;
}
