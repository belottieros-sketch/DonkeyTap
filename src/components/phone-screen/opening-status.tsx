import { io } from "next/cache";
import { Suspense, type ReactNode } from "react";

import { OpeningStatus, type Ctx } from "./phone-screen";

/** Solo server: l'ora corrente va letta a ogni richiesta, mai nella parte prerenderizzata. */
async function OpeningStatusNow({ ctx }: { ctx: Ctx }) {
  await io();
  return <OpeningStatus ctx={ctx} />;
}

export function renderOpening(ctx: Ctx) {
  return (
    <Suspense fallback={<p className="h-5" />}>
      <OpeningStatusNow ctx={ctx} />
    </Suspense>
  );
}

async function Now({ render }: { render: () => ReactNode }) {
  await io();
  return <>{render()}</>;
}

/** Blocchi che dipendono dall'ora (T5): finché non arrivano si vede il blocco senza evidenziazioni. */
export function renderNow(render: () => ReactNode, fallback: ReactNode) {
  return (
    <Suspense fallback={fallback}>
      <Now render={render} />
    </Suspense>
  );
}
