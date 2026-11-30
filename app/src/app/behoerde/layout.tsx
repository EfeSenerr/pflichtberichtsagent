import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { SubNav } from "@/components/state/SubNav";

export default function BehoerdeLayout({ children }: LayoutProps<"/behoerde">) {
  return (
    <AppShell persona="behoerde">
      <Suspense fallback={<div className="h-12 border-b border-border bg-surface" />}>
        <SubNav />
      </Suspense>
      {children}
    </AppShell>
  );
}
