import { PinStar } from "@/features/navigation/workspace/PinStar";
import type { ReactNode } from "react";

/**
 * Kopf der Advisor-Seiten: tiefes Indigo mit hellem Text (Richtung C aus dem
 * Optik-Vorschlag). Rechts darf eine Hauptaktion stehen, darunter ein freier
 * Platz fuer Chips oder Reiter (`children`).
 */
export function AdvisorPageHeader({
  title,
  text,
  action,
  pinTitle,
  children,
}: {
  /** Wird seit den Stilregeln v2 (18.12.2026) nicht mehr gezeigt: kein Label ueber dem Titel. Bleibt, damit Aufrufer nichts aendern muessen. */
  eyebrow?: string;
  title: string;
  text?: string | null;
  action?: ReactNode;
  /** Name der Seite fuer den Schnellzugriff, wenn die Ueberschrift allein nicht genuegt (z. B. "Team › Personen"). */
  pinTitle?: string;
  children?: ReactNode;
}) {
  return (
    <header className="advisor-hero rounded-panel p-6 sm:p-8">
      <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-start gap-3">
            <h1 className="min-w-0 break-words text-title font-bold text-balance sm:text-display">{title}</h1>
            <PinStar tone="dark" title={pinTitle} />
          </div>
          {text ? <p className="mt-3 max-w-2xl text-lead text-night-text">{text}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children ? <div className="relative z-10 mt-5">{children}</div> : null}
    </header>
  );
}
