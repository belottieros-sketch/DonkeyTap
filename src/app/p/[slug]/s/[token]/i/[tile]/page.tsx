import { Suspense } from "react";

import { ScreenRoute, screenMetadata } from "@/components/phone-screen/screen-route";
import { ScreenSkeleton } from "@/components/phone-screen/status-screens";

export function generateMetadata({ params }: PageProps<"/p/[slug]/s/[token]/i/[tile]">) {
  return screenMetadata(params);
}

export default function Page({ params, searchParams }: PageProps<"/p/[slug]/s/[token]/i/[tile]">) {
  return (
    <Suspense fallback={<ScreenSkeleton />}>
      <ScreenRoute params={params} searchParams={searchParams} />
    </Suspense>
  );
}
