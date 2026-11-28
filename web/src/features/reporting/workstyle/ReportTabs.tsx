"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

/**
 * Reiter fuer die Berichte (Align-Berichte 11/2026).
 *
 * Alle Abschnitte werden vom Server gerendert; hier wird nur umgeschaltet. Im Druck erscheinen alle Abschnitte
 * untereinander mit ihrer Ueberschrift (siehe report.css). Sprunglinks wie `#k-EVI` waehlen den passenden Reiter,
 * klappen eine zugeklappte Karte auf und scrollen dorthin.
 */
export function ReportTabs({ tabs, label }: { tabs: { id: string; label: string; children: ReactNode }[]; label: string }) {
  const [active, setActive] = useState(tabs[0]?.id ?? "");

  const follow = useCallback(() => {
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (!id) return;
    const el = document.getElementById(id);
    if (!el) return;
    const panel = el.closest<HTMLElement>("[data-report-panel]");
    if (panel?.dataset.reportPanel) setActive(panel.dataset.reportPanel);
    if (el instanceof HTMLDetailsElement) el.open = true;
    window.requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, []);

  useEffect(() => {
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [follow]);

  return (
    <div className="rp-tabs-wrap">
      <div role="tablist" aria-label={label} className="rp-tabs ws-no-print">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={active === tab.id}
            aria-controls={`panel-${tab.id}`}
            className="rp-tab"
            onClick={() => setActive(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <section key={tab.id} id={`panel-${tab.id}`} role="tabpanel" aria-labelledby={`tab-${tab.id}`} data-report-panel={tab.id} hidden={active !== tab.id} className="rp-panel">
          <h2 className="rp-panel-title">{tab.label}</h2>
          {tab.children}
        </section>
      ))}
    </div>
  );
}
