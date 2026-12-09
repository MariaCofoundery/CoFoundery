import Link from "next/link";

/** Ausführlicher Bericht | „Nur Arbeitsweise“ (kurz) im Reiter Auswertung des Team-Arbeitsplatzes (02.12.2026; seit 09.12.2026 steht der ausführliche Bericht vorn und ist der Einstieg). Nur Wege, keine Daten. */
export function ProgramCompareTabs({ programId, active, labels }: { programId: string; active: "short" | "long"; labels: { label: string; short: string; long: string } }) {
  const base = `/advisor/teams/${encodeURIComponent(programId)}/teamvergleich`;
  const tab = (key: "short" | "long", href: string, text: string) => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold ${active === key ? "bg-[#0b1f3a] text-white" : "text-slate-700 hover:bg-slate-100"}`}
    >
      {text}
    </Link>
  );
  return (
    <nav aria-label={labels.label} className="ws-no-print no-print mt-4 inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">
      {tab("long", `${base}/ausfuehrlich`, labels.long)}
      {tab("short", base, labels.short)}
    </nav>
  );
}
