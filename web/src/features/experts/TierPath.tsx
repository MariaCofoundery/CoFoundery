import { getTranslations } from "next-intl/server";
import type { AdvisorStanding } from "@/features/experts/standing";

const STEPS = ["registered", "admitted", "expert"] as const;
/** Wie weit der Balken reicht: bis zur Mitte des naechsten Schritts, damit "unterwegs" sichtbar ist. */
const FILL: Record<1 | 2 | 3, string> = { 1: "22%", 2: "62%", 3: "100%" };

/**
 * Der eigene Weg im Kopf der Seite Anbieten: drei Schritte, ein Balken im Logo-Verlauf (.brand-moment), der sich beim
 * Oeffnen einmal fuellt (.tier-fill; ohne Bewegung, wenn weniger Bewegung eingestellt ist). Nur der eigene Stand.
 */
export async function TierPath({ standing, locale }: { standing: AdvisorStanding; locale: string }) {
  const t = await getTranslations("advisor.offer");
  const since = standing.tierSince
    ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "Europe/Berlin" }).format(new Date(standing.tierSince))
    : null;
  return (
    <div>
      <ol className="grid grid-cols-3 gap-4">
        {STEPS.map((step, index) => {
          const reached = standing.tier >= index + 1;
          const current = standing.tier === index + 1;
          return (
            <li key={step} aria-current={current ? "step" : undefined}>
              <p className={`flex items-center gap-1.5 text-small font-semibold ${reached ? "text-white" : "text-night-text/70"}`}>
                {reached ? (
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="text-glow">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                ) : null}
                {t(`steps.${step}.title`)}
              </p>
              <p className="mt-0.5 text-micro text-night-text/80">
                {current && since && index > 0 ? t("since", { date: since }) : t(`steps.${step}.hint`)}
              </p>
            </li>
          );
        })}
      </ol>
      <div
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={3}
        aria-valuenow={standing.tier}
        aria-label={t("progressLabel", { tier: standing.tier })}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/12"
      >
        <i className="brand-moment tier-fill block h-full rounded-full" style={{ width: FILL[standing.tier] }} />
      </div>
    </div>
  );
}
