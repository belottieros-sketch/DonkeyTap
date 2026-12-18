import { Suspense } from "react";

import { ScreenSkeleton } from "@/components/phone-screen/status-screens";

import { Preview } from "./preview";

export default function Page({ params, searchParams }: PageProps<"/app/p/[id]/anteprima">) {
  return (
    <Suspense fallback={<ScreenSkeleton />}>
      <Inner params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Inner({ params, searchParams }: Pick<PageProps<"/app/p/[id]/anteprima">, "params" | "searchParams">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return <Preview id={id} query={query} />;
}
