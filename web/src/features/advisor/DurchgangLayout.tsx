"use client";

import { useEffect, useState, type ReactNode } from "react";

const KEY = "durchgang-schritte-eingeklappt";

/**
 * Die Schrittliste links laesst sich einklappen (09.12.2026, Rueckmeldung aus dem Live-Durchgang): dann steht nur noch der Schritt da. Die Wahl
 * merkt sich dieser Browser (nur eine Bequemlichkeit, nichts Wichtiges); ohne Speicher ist die Liste offen.
 */
export function DurchgangLayout({ steps, children, labels }: { steps: ReactNode; children: ReactNode; labels: { hide: string; show: string } }) {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(KEY) === "1");
    } catch {
      // Kein Speicher: die Liste bleibt offen.
    }
  }, []);
  const toggle = () => {
    setCollapsed((value) => {
      try {
        window.localStorage.setItem(KEY, value ? "0" : "1");
      } catch {
        // egal
      }
      return !value;
    });
  };
  const button = (
    <button type="button" onClick={toggle} aria-expanded={!collapsed} className="ws-no-print no-print hidden min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 lg:inline-flex" data-durchgang-toggle>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M9 4v16" />
      </svg>
      {collapsed ? labels.show : labels.hide}
    </button>
  );
  return (
    <div className={`mt-6 grid items-start gap-6 ${collapsed ? "lg:grid-cols-[minmax(0,1fr)]" : "lg:grid-cols-[16rem_minmax(0,1fr)]"}`}>
      {collapsed ? null : <aside className="ws-no-print no-print grid gap-3 lg:sticky lg:top-4">{button}{steps}</aside>}
      <div className="grid gap-5">
        {collapsed ? <div>{button}</div> : null}
        {children}
      </div>
    </div>
  );
}
