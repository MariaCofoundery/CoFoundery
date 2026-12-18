import Link from "next/link";

/**
 * Der Seitenkopf der Stilregeln v2: Titel, hoechstens ein Satz darunter, Aktionen rechts. Danach beginnt
 * der Inhalt. Absichtlich ohne kleines gesperrtes Label darueber - der Stapel aus Label, Titel und
 * Einleitung war das KI-Muster aus dem Designbefund (18.12.2026). Wo ein Label etwas sagt (Status, Datum),
 * gehoert es als Chip neben den Titel (`meta`).
 */
export function PageHeader({
  title,
  intro,
  meta,
  actions,
  back,
}: {
  title: React.ReactNode;
  /** Ein Satz. Was laenger ist, gehoert in den Inhalt. */
  intro?: React.ReactNode;
  /** Zustand oder Datum neben dem Titel, z. B. ein chip(). */
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0 max-w-3xl">
        {back ? (
          <Link href={back.href} className="mb-3 inline-flex min-h-8 items-center gap-1.5 text-small font-medium text-muted hover:text-action-ink">
            <span aria-hidden="true">←</span>
            {back.label}
          </Link>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-title font-bold text-balance break-words text-ink md:text-display">{title}</h1>
          {meta}
        </div>
        {intro ? <p className="mt-2 max-w-2xl text-lead text-muted">{intro}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}
