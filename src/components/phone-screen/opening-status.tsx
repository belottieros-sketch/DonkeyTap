import { io } from "next/cache";
import { Suspense } from "react";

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
