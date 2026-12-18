import Link from "next/link";
import { Suspense } from "react";

import { checkHealth } from "@/lib/health";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col gap-6 px-4 py-10">
      <header className="flex flex-col gap-1">
        <p className="text-xs font-semibold tracking-[0.2em] text-muted uppercase">
          Donkey Lab
        </p>
        <h1 className="text-3xl font-bold">DonkeyTap</h1>
        <p className="text-muted">Ambiente di prova · tappa T2</p>
      </header>

      <section
        aria-labelledby="status-title"
        className="rounded-2xl border border-line bg-surface p-4"
      >
        <h2 id="status-title" className="mb-3 text-base font-semibold">
          Stato del servizio
        </h2>
        <Suspense fallback={<StatusRows database="…" version="…" pending />}>
          <LiveStatus />
        </Suspense>
      </section>

      <section aria-labelledby="examples-title" className="flex flex-col gap-2">
        <h2 id="examples-title" className="text-base font-semibold">
          Schermate di esempio (dati inventati)
        </h2>
        <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
          {EXAMPLES.map(([href, label]) => (
            <li key={href}>
              <Link href={href} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2">
                <span>{label}</span>
                <span className="font-mono text-xs text-muted break-all">{href}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <Link href="/app" className="flex min-h-12 items-center justify-center rounded-2xl bg-foreground px-4 font-semibold text-background" data-testid="editor-link">
        Entra nell&apos;editor (solo con invito)
      </Link>

      <p className="text-sm text-muted">
        Questa pagina serve solo a verificare pubblicazione, database e
        schermate di esempio. Non è la pagina pubblica del prodotto.
      </p>
    </main>
  );
}

const EXAMPLES = [
  ["/p/trattoria-del-molo", "Ristorante"],
  ["/p/casa-atlantico", "Casa vacanza"],
  ["/p/comune-di-esempio", "Comune"],
  ["/p/laura-esempio", "Persona"],
  ["/p/solar-esempio", "Azienda"],
  ["/p/vuoto-esempio", "Stato: profilo vuoto"],
  ["/p/sospeso-esempio", "Stato: sospeso"],
  ["/p/non-esiste", "Stato: non trovato"],
] as const;

async function LiveStatus() {
  const report = await checkHealth();
  return (
    <StatusRows
      database={report.database === "ok" ? "Raggiungibile" : "Non raggiungibile"}
      ok={report.database === "ok"}
      version={report.version}
    />
  );
}

function StatusRows({
  database,
  version,
  ok,
  pending = false,
}: {
  database: string;
  version: string;
  ok?: boolean;
  pending?: boolean;
}) {
  const suffix = pending ? "-pending" : "";
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
      <dt className="text-muted">Database</dt>
      <dd data-testid={`db-status${suffix}`} data-ok={ok === undefined ? undefined : String(ok)}>
        {ok === undefined ? database : (
          <span className={ok ? "text-ok" : "text-error"}>
            <span aria-hidden="true">{ok ? "● " : "○ "}</span>
            {database}
          </span>
        )}
      </dd>
      <dt className="text-muted">Versione</dt>
      <dd className="font-mono break-all" data-testid={`app-version${suffix}`}>
        {version}
      </dd>
    </dl>
  );
}
