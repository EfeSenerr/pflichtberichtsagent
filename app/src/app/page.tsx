import Link from "next/link";
import { ArrowRight, Building2, Landmark, ShieldCheck, Sparkles, Database } from "lucide-react";
import { FlagMark } from "@/components/AppShell";

export default function Home() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-6xl items-center gap-2.5 px-6">
        <FlagMark />
        <span className="text-[15px] font-semibold tracking-tight">Pflichtbericht</span>
        <span className="ml-2 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-muted">Demo · Republik Österreich</span>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-10 pt-16">
        <p className="mb-4 flex items-center gap-2 text-[13px] font-medium text-brand">
          <Sparkles className="h-4 w-4" /> Pflichtberichtsagent
        </p>
        <h1 className="max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight text-balance">
          Melden, was nötig ist. Einmal. <span className="text-muted">Den Rest erledigt der Agent.</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted text-pretty">
          Unternehmen fragen in eigenen Worten, welche Pflichten sie betreffen. Der Agent kennt den geprüften Pflichtenkatalog des
          Bundes, nutzt vorhandene Registerdaten und füllt Meldungen vor. Die Behörde prüft mit KI-Unterstützung, entscheidet aber
          selbst.
        </p>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-6 md:grid-cols-2">
        <Link
          href="/unternehmen"
          className="group relative overflow-hidden rounded-2xl border border-border bg-surface p-7 transition hover:border-brand/40 hover:shadow-[0_8px_30px_-12px_rgba(200,16,46,0.25)]"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-brand">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold">Unternehmensservice</h2>
              <p className="text-[13px] text-muted">Angemeldet als Maria Steiner · Alpenholz Möbel GmbH</p>
            </div>
          </div>
          <p className="mt-5 text-[15px] leading-relaxed text-muted">
            Pflichten-Check, vorausgefüllte Formulare mit Quellenangabe, Upload von Dokumenten und Einreichung mit einem Klick.
          </p>
          <span className="mt-6 inline-flex items-center gap-1.5 text-[14px] font-medium text-brand">
            Als Unternehmen starten <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </span>
        </Link>

        <Link
          href="/behoerde"
          className="group relative overflow-hidden rounded-2xl border border-border bg-surface p-7 transition hover:border-state/40 hover:shadow-[0_8px_30px_-12px_rgba(31,58,95,0.3)]"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-state-soft text-state">
              <Landmark className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold">Behördenportal</h2>
              <p className="text-[13px] text-muted">Angemeldet als Mag. Lukas Berger · BMF, Register wirtschaftlicher Eigentümer</p>
            </div>
          </div>
          <p className="mt-5 text-[15px] leading-relaxed text-muted">
            Eingangskorb mit KI-Vorprüfung gegen Firmenbuch, WiEReG-Register und Sanktionslisten. Entscheidung bleibt beim Menschen.
          </p>
          <span className="mt-6 inline-flex items-center gap-1.5 text-[14px] font-medium text-state">
            Als Behörde starten <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </span>
        </Link>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-6 py-16 text-[14px] md:grid-cols-3">
        {[
          { icon: Database, t: "Once-only", d: "Daten aus Firmenbuch, Finanzamt und Registern werden wiederverwendet, nicht neu abgefragt." },
          { icon: ShieldCheck, t: "Mensch entscheidet", d: "KI bereitet vor und begründet mit Rechtsquelle. Freigabe und Bescheid bleiben menschlich." },
          { icon: Sparkles, t: "Souverän betreibbar", d: "Azure AI Foundry, EU Data Zone. Modell austauschbar gegen das BRZ-LLM." },
        ].map(({ icon: Icon, t, d }) => (
          <div key={t} className="border-t border-border pt-5">
            <Icon className="h-4 w-4 text-muted" />
            <h3 className="mt-3 font-semibold">{t}</h3>
            <p className="mt-1.5 leading-relaxed text-muted">{d}</p>
          </div>
        ))}
      </section>

      <footer className="mx-auto max-w-6xl px-6 pb-10 text-[12px] text-muted">
        Prototyp. Alle Unternehmens- und Personendaten sind fiktiv. Rechtstexte: RIS (data.bka.gv.at).
      </footer>
    </div>
  );
}
