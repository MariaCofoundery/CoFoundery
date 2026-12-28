import type { AppLocale } from "@/i18n/config";
import { workstyleAreas } from "@/features/reporting/workstyle/display";
import { validProductProfile, type ProductProfile } from "@/features/reporting/workstyle/model";
import { AREAS } from "@/features/reporting/workstyle/model";
import { workstylePoles } from "@/features/reporting/workstyle/display";
import { personDirection } from "@/features/reporting/workstyle/narrative";

/**
 * „Wie ich arbeite" auf der Profilseite: die Bereiche, in denen die Antworten getragen in eine Richtung zeigen,
 * mit den beiden Polen des Bereichs. Eine Lage zwischen zwei Polen - keine Zahl, kein Fuellstand. Hoechstens drei.
 */
export function workDirectionBars(profile: ProductProfile | null | undefined, locale: AppLocale) {
  if (!profile || !validProductProfile(profile)) return [];
  const areas = workstyleAreas(locale);
  const poles = workstylePoles(locale);
  return AREAS.flatMap((area) => {
    const side = personDirection(profile, area.key);
    const text = areas.find((entry) => entry.key === area.key);
    return side && text ? [{ key: area.key, label: text.team, left: poles[area.key].left, right: poles[area.key].right, side }] : [];
  }).slice(0, 3);
}
