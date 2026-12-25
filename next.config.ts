import type { NextConfig } from "next";
import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
  PHASE_PRODUCTION_SERVER,
} from "next/constants";

import { serverEnv } from "./src/lib/env";
import { OLD_SITE_PATHS } from "./src/lib/site/routes";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Indirizzi italiani della fase 3 → pagine italiane della fase 4 (308, per sempre).
  // L'inglese sta alla radice: chi scrive /en o /en/prices arriva lì (fase 6).
  async redirects() {
    return [
      ...Object.entries(OLD_SITE_PATHS).map(([source, destination]) => ({ source, destination, permanent: true })),
      { source: "/en", destination: "/", permanent: true },
      { source: "/en/:path*", destination: "/:path*", permanent: true },
    ];
  },
  // Service worker della web app (T5.5): sempre la versione nuova.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
  // Font dei cartoncini (T3): letti dal disco dalla rotta dei download.
  outputFileTracingIncludes: {
    "/app/p/[id]/qr/[qr]/[file]": ["./assets/fonts/*.ttf"],
    "/api/og/[lang]/[page]": ["./assets/fonts/*.ttf", "./public/brand/donkeytap.svg"],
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
