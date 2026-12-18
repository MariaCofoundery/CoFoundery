import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { AreaCard } from "@/features/dashboard/areasModel";
import { FounderIcon } from "@/features/navigation/founder/FounderIcon";
import { CARD_LINK } from "@/features/ui/design";

// Eine Farbe fuer alle Bereiche: Lila heisst "hier geht es weiter". Die vier Bereichsfarben (Lila, Gruen, Blau, Orange)
// waren Zierde und konkurrierten mit den Zustaenden (Stilregeln v2, 18.12.2026).
const TONE = { icon: "bg-action-soft text-action-ink", chip: "text-action-ink", link: "text-action-ink", bar: "bg-action" } as const;

/**
 * "Deine Bereiche" (Entwurf 17.11.2026, Version 2): vier Kacheln. Genutzte Bereiche stehen zuerst, mit Stand in Worten (was fertig ist, was fehlt,
 * ob das Profil sichtbar ist) und einem Knopf. Bereiche, in denen noch nichts passiert ist, bleiben ruhig: gestrichelter Rand, ein Satz als Einladung,
 * "Einrichten". Der Stand ist eine Tatsache - kein Prozent, kein Gesamtwert, keine Rangfolge. Bei Align zeigen vier Striche, wie viele Teile fertig sind
 * (nur fuer das Auge; fuer Screenreader steht es als Satz da).
 */
export async function AreaTiles({ areas, className = "" }: { areas: AreaCard[]; className?: string }) {
  const t = await getTranslations("dashboard.start");
  if (areas.length === 0) return null;
  const used = areas.filter((area) => area.chosen);
  const quiet = areas.filter((area) => !area.chosen);

  const status = (area: AreaCard): string => {
    if (area.key === "align") {
      const names = (keys: readonly string[]) => keys.map((key) => t(`stand.parts.${key}`)).join(", ");
      return area.missingParts.length === 0 ? t("areas.status.align.all") : area.doneParts.length === 0 ? t("areas.status.align.none") : t("areas.status.align.some", { done: names(area.doneParts), missing: names(area.missingParts) });
    }
    if (area.key === "advise") return t("areas.status.advise.started");
    return t(`areas.status.${area.key}.${area.detail ?? "draft"}`);
  };

  return (
    <section aria-labelledby="dashboard-areas-title" data-dashboard-areas className={className}>
      <h2 id="dashboard-areas-title" className="mb-3 text-heading font-semibold text-ink">{t("areas.title")}</h2>
      <ul className="grid gap-3.5 sm:grid-cols-2">
        {used.map((area) => (
          <li key={area.key}>
            <Link href={area.href} className={`${CARD_LINK} flex h-full min-h-[156px] flex-col gap-2`}>
              <span className="flex items-center gap-3">
                <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-control text-heading font-bold ${TONE.icon}`}><FounderIcon name={area.key === "advise" ? "people" : area.key} size={22} /></span>
                <span className="min-w-0">
                  <span className="block text-heading font-semibold text-ink">{t(`areas.${area.key}.name`)}</span>
                  <span className={`block text-small font-semibold ${TONE.chip}`}>{t(`areas.state.${area.state}`)}</span>
                </span>
              </span>
              <span className="text-body text-ink-soft">{status(area)}</span>
              {area.key === "align" ? (
                <span className="flex gap-1" role="img" aria-label={t("areas.partsDone", { done: area.doneParts.length })}>
                  {[0, 1, 2, 3].map((i) => <span key={i} aria-hidden="true" className={`h-1.5 w-6 rounded-full ${i < area.doneParts.length ? TONE.bar : "bg-line-strong"}`} />)}
                </span>
              ) : null}
              <span className={`mt-auto pt-1 text-body font-semibold ${TONE.link}`}>
                {t(area.state === "open" ? "areas.setup" : area.state === "started" ? "areas.continue" : "areas.view")} →
              </span>
            </Link>
          </li>
        ))}
        {quiet.map((area) => (
          <li key={area.key}>
            <Link href={area.href} className="flex h-full min-h-[156px] flex-col gap-2 rounded-card border-2 border-dashed border-line-strong p-5 transition hover:bg-surface/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action">
              <span className="flex items-center gap-3">
                <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-control text-heading font-bold opacity-70 ${TONE.icon}`}><FounderIcon name={area.key === "advise" ? "people" : area.key} size={22} /></span>
                <span className="min-w-0">
                  <span className="block text-heading font-semibold text-ink-soft">{t(`areas.${area.key}.name`)}</span>
                  <span className="block text-small font-semibold text-muted">{t("areas.notSetUp")}</span>
                </span>
              </span>
              <span className="text-body text-muted">{t(`areas.${area.key}.also`)}</span>
              <span className={`mt-auto pt-1 text-body font-semibold ${TONE.link}`}>{t("areas.setup")} →</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
