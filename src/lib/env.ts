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
  /**
   * Cloudflare Turnstile (registrazione libera), chiave pubblica. Facoltativa:
   * fuori dalla produzione si usano le chiavi di prova di Cloudflare.
   */
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(10).optional(),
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
  /** Cloudflare Turnstile, chiave segreta: solo nelle variabili di Vercel. */
  TURNSTILE_SECRET_KEY: z.string().min(10).optional(),
  /**
   * Avviso per email delle richieste di licenza: chiave API di Resend e
   * indirizzo dell'admin. Facoltative: senza, le richieste restano nell'admin.
   */
  RESEND_API_KEY: z.string().min(10).optional(),
  LICENCE_NOTIFY_TO: z.string().email().optional(),
  /**
   * Icona Modulo: chiave per cifrare l'email di avviso del titolare (almeno 32
   * caratteri a caso). Facoltativa: senza, il titolare non riceve l'email ma
   * trova comunque le richieste nell'editor.
   */
  FORM_NOTIFY_SECRET: z.string().min(32).optional(),
  /** "production" su Vercel Production: lì le chiavi di prova di Turnstile non valgono. */
  VERCEL_ENV: z.string().optional(),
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
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined,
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
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY || undefined,
    RESEND_API_KEY: process.env.RESEND_API_KEY || undefined,
    LICENCE_NOTIFY_TO: process.env.LICENCE_NOTIFY_TO || undefined,
    FORM_NOTIFY_SECRET: process.env.FORM_NOTIFY_SECRET || undefined,
    VERCEL_ENV: process.env.VERCEL_ENV,
  });
  return serverCache;
}

export const schemas = { publicSchema, serverSchema };
