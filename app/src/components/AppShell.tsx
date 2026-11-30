import Link from "next/link";
import { Building2, Landmark } from "lucide-react";

/** Red-white-red flag mark used as the product logo. */
export function FlagMark({ className = "h-5 w-7" }: { className?: string }) {
  return (
    <span className={`inline-flex flex-col overflow-hidden rounded-[3px] ring-1 ring-black/10 ${className}`} aria-hidden>
      <span className="flex-1 bg-brand" />
      <span className="flex-1 bg-white" />
      <span className="flex-1 bg-brand" />
    </span>
  );
}

type Persona = "unternehmen" | "behoerde";

/** Top bar shared by both portals. Persona switch = mocked login (ID Austria / Entra ID in production). */
export function AppShell({ persona, children }: { persona: Persona; children: React.ReactNode }) {
  const isState = persona === "behoerde";
  return (
    <div className="flex min-h-screen flex-col">
      <header className={`sticky top-0 z-30 border-b border-border ${isState ? "bg-state text-white" : "bg-surface/90 backdrop-blur"}`}>
        <div className="mx-auto flex h-14 max-w-[1680px] items-center gap-4 px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <FlagMark />
            <span className="text-[15px] font-semibold tracking-tight">Pflichtbericht</span>
            <span className={`text-[13px] ${isState ? "text-white/60" : "text-muted"}`}>
              {isState ? "Behördenportal" : "Unternehmensservice"}
            </span>
          </Link>
          <nav className="ml-auto flex items-center gap-1 rounded-full p-1 text-[13px] ring-1 ring-inset ring-current/15">
            <Link
              href="/unternehmen"
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 transition ${!isState ? "bg-foreground text-white" : "text-white/70 hover:text-white"}`}
            >
              <Building2 className="h-3.5 w-3.5" /> Unternehmen
            </Link>
            <Link
              href="/behoerde"
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 transition ${isState ? "bg-white text-state" : "text-muted hover:text-foreground"}`}
            >
              <Landmark className="h-3.5 w-3.5" /> Behörde
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
