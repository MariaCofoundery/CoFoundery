import { PinStar } from "@/features/navigation/workspace/PinStar";
import Link from "next/link";
import type { ReactNode } from "react";

export type AdvisorTab = { key: string; label: string; href: string; active: boolean };

/**
 * Kopf der Advisor-Detailseiten (Person, Team, Gruppenauswertung):
 * Zurueck zu „Begleitung", Marken-Flaeche mit Name und Zeile darunter, Chips
 * fuer das, was freigegeben ist, und - wenn es mehrere Ansichten gibt - die
 * Reiter.
 *
 * Es stehen nur Chips fuer das, was FREIGEGEBEN ist. Ein Chip „nicht
 * freigegeben" waere eine Aussage ueber den Menschen und eine Aufforderung,
 * danach zu fragen - beides will diese Seite nicht.
 */
export function AdvisorDetailHeader({
  backLabel,
  title,
  subtitle,
  chips = [],
  tabs = [],
  tabsLabel,
  children,
}: {
  backLabel: string;
  /** Seit den Stilregeln v2 nicht mehr gezeigt (kein Label ueber dem Titel). */
  eyebrow?: string;
  title: string;
  subtitle?: string | null;
  chips?: string[];
  tabs?: AdvisorTab[];
  tabsLabel?: string;
  children?: ReactNode;
}) {
  return (
    <header>
      <Link
        href="/advisor/begleitung"
        className="ws-no-print inline-flex min-h-11 items-center text-small font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
      >
        ← {backLabel}
      </Link>
      <div className="advisor-hero mt-2 rounded-panel p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <h1 className="min-w-0 break-words text-title font-bold text-balance sm:text-display">{title}</h1>
          <PinStar tone="dark" />
        </div>
        {subtitle ? <p className="mt-2 text-lead text-night-text">{subtitle}</p> : null}
        {chips.length > 0 ? (
          <ul className="mt-5 flex flex-wrap gap-2">
            {chips.map((chip) => (
              <li key={chip} className="rounded-full bg-white/12 px-3 py-1 text-micro font-semibold text-white">
                {chip}
              </li>
            ))}
          </ul>
        ) : null}
        {children}
      </div>
      {tabs.length > 1 ? (
        <nav aria-label={tabsLabel} className="ws-no-print -mx-4 mt-5 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
          <ul className="flex min-w-max items-end gap-1">
            {tabs.map((tab) => (
              <li key={tab.key}>
                <Link
                  href={tab.href}
                  aria-current={tab.active ? "page" : undefined}
                  className={`-mb-px inline-flex min-h-11 items-center whitespace-nowrap border-b-2 px-3 text-small transition sm:px-4 ${
                    tab.active
                      ? "border-violet-500 font-semibold text-ink"
                      : "border-transparent font-medium text-muted hover:border-line hover:text-ink"
                  }`}
                >
                  {tab.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
