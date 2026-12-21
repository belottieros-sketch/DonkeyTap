import { z } from "zod";

/**
 * Variabili d'ambiente lette e controllate in un solo punto.
 * Se ne manca una o è sbagliata, l'app si ferma con un messaggio chiaro.
 *
 * Le variabili NEXT_PUBLIC_* finiscono nel browser: vanno lette con il nome
 * scritto per intero, altrimenti Next.js non le inserisce nel bundle.
 */

const httpUrl = z
  .url({ protocol: /^https?$/ })
  .transform((value) => value.replace(/\/+$/, ""));

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: httpUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  /** Indirizzo pubblico dell'app, senza barra finale. */
  NEXT_PUBLIC_SITE_URL: httpUrl,
});

const serverSchema = publicSchema.extend({
  /**
   * Indirizzo base stampato nei QR (es. https://donkeytap.com).
   * Non va mai scritto nel codice: un QR stampato non può cambiare dominio.
   */
  QR_BASE_URL: httpUrl,
  /**
   * Accessi esterni accesi in Supabase (T5.5), separati da virgole: "google",
   * "apple". Facoltativa: vuota, l'ospite entra solo con il codice via email.
   */
  AUTH_PROVIDERS: z
    .string()
    .optional()
    .transform((value) =>
      (value ?? "")
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter((item): item is "google" | "apple" => item === "google" || item === "apple"),
    ),
});

export type PublicEnv = z.infer<typeof publicSchema>;
export type ServerEnv = z.infer<typeof serverSchema>;

function format(error: z.ZodError): string {
  return error.issues
    .map((issue) => `  - ${issue.path.join(".") || "(radice)"}: ${issue.message}`)
    .join("\n");
}

export function parseEnv<T extends z.ZodType>(
  schema: T,
  source: Record<string, string | undefined>,
): z.infer<T> {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new Error(
      `Variabili d'ambiente mancanti o non valide:\n${format(result.error)}\n` +
        "Controlla .env.local (in locale) o le impostazioni del progetto su Vercel. " +
        "L'elenco completo è in .env.example.",
    );
  }
  return result.data;
}

function readPublic(): Record<string, string | undefined> {
  return {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  };
}

let publicCache: PublicEnv | undefined;
let serverCache: ServerEnv | undefined;

/** Variabili utilizzabili anche nel browser. */
export function publicEnv(): PublicEnv {
  publicCache ??= parseEnv(publicSchema, readPublic());
  return publicCache;
}

/** Variabili solo per il server. Non importare nei componenti client. */
export function serverEnv(): ServerEnv {
  serverCache ??= parseEnv(serverSchema, {
    ...readPublic(),
    QR_BASE_URL: process.env.QR_BASE_URL,
    AUTH_PROVIDERS: process.env.AUTH_PROVIDERS,
  });
  return serverCache;
}

export const schemas = { publicSchema, serverSchema };
