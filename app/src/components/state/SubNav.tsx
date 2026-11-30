"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { BarChart3, Inbox, RotateCcw } from "lucide-react";
import { OFFICER } from "@/app/behoerde/_lib/view";

export const REFRESH_EVENT = "behoerde:refresh";

const TABS = [
  { href: "/behoerde", label: "Eingangskorb", Icon: Inbox, match: (p: string) => p === "/behoerde" || p.startsWith("/behoerde/fall") },
  { href: "/behoerde/dashboard", label: "Deregulierungs-Dashboard", Icon: BarChart3, match: (p: string) => p.startsWith("/behoerde/dashboard") },
];

export function SubNav() {
  const pathname = usePathname();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function reset() {
    setBusy(true);
    try {
      await fetch("/api/behoerde/reset", { method: "POST" });
      window.dispatchEvent(new Event(REFRESH_EVENT));
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  return (
    <div className="sticky top-14 z-20 border-b border-border bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-12 max-w-[1680px] items-center gap-6 px-6">
        <nav aria-label="Behördenportal" className="flex h-full items-stretch gap-1">
          {TABS.map(({ href, label, Icon, match }) => {
            const active = match(pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "relative flex items-center gap-2 px-3 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-state/40",
                  active ? "text-state" : "text-muted hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
                {active && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-state" aria-hidden />}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-4">
          {confirm ? (
            <div className="flex items-center gap-2 text-[12px]" role="group" aria-label="Demo zurücksetzen bestätigen">
              <span className="text-muted">Alle Demo-Fälle auf Ausgangsstand?</span>
              <button
                type="button"
                onClick={() => setConfirm(false)}
                className="rounded-md px-2 py-1 text-muted hover:bg-surface-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-state"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={reset}
                disabled={busy}
                className="rounded-md bg-foreground px-2.5 py-1 font-medium text-white hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-state disabled:opacity-60"
              >
                {busy ? "Wird zurückgesetzt…" : "Zurücksetzen"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirm(true)}
              className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] text-muted hover:bg-surface-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-state"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              Demo zurücksetzen
            </button>
          )}
          <span className="h-6 w-px bg-border" aria-hidden />
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-state text-[11px] font-semibold text-white" aria-hidden>
              {OFFICER.initials}
            </span>
            <span className="hidden leading-tight sm:block">
              <span className="block text-[13px] font-medium">{OFFICER.name}</span>
              <span className="block text-[11px] text-muted">{OFFICER.unit}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
