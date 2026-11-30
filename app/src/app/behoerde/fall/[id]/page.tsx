import type { Metadata } from "next";
import { Suspense } from "react";
import { CaseSkeleton, CaseView } from "@/components/state/CaseView";

export const metadata: Metadata = { title: "Fall – Behördenportal · Pflichtbericht" };

async function CaseLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CaseView id={decodeURIComponent(id)} />;
}

export default function CasePage({ params }: PageProps<"/behoerde/fall/[id]">) {
  return (
    <Suspense fallback={<CaseSkeleton />}>
      <CaseLoader params={params} />
    </Suspense>
  );
}
