import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { CompanyWorkspace } from "@/components/company/CompanyWorkspace";

export const metadata: Metadata = { title: "Unternehmensservice · Pflichtbericht" };

function Skeleton() {
  return (
    <div className="mx-auto grid h-[calc(100dvh-57px)] max-w-[1680px] grid-cols-[300px_minmax(0,1fr)_440px] 2xl:grid-cols-[330px_minmax(0,1fr)_520px] gap-4 px-6 py-4" aria-busy>
      <div className="space-y-4">
        <div className="h-64 rounded-xl border border-border bg-surface" />
        <div className="h-40 rounded-xl border border-border bg-surface" />
      </div>
      <div className="rounded-xl border border-border bg-surface" />
      <div className="rounded-xl border border-border bg-surface" />
    </div>
  );
}

export default function UnternehmenPage() {
  return (
    <AppShell persona="unternehmen">
      <Suspense fallback={<Skeleton />}>
        <CompanyWorkspace />
      </Suspense>
    </AppShell>
  );
}
