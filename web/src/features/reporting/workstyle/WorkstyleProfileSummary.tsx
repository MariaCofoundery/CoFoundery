import type { AppLocale } from "@/i18n/config";
import { reportText } from "./display";
import { WorkstyleGlance } from "@/features/reporting/workstyle/WorkstyleGlance";
import { individualTileDetails } from "@/features/reporting/workstyle/individualTileDetails";
import { validProductProfile, type ProductProfile } from "@/features/reporting/workstyle/model";
import { individualNarratives } from "@/features/reporting/workstyle/narrative";
import "@/features/reporting/workstyle/report.css";

/**
 * „Wie du arbeitest" auf „Das bist du" - die Kurzfassung (Phase 1, Profil; neu gestaltet 11/2026).
 *
 * Dieselben sechs Kacheln wie im Einzelbericht: je Bereich eine Spur mit allen Situations-Punkten (Haeufung = durchgehend,
 * Streuung = je nach Situation), darunter "Mehr dazu" mit Beschreibung, "Fuers Team" und den Situationen im Einzelnen.
 * Vorher stand hier eine eigene, aeltere Fassung ohne Berichts-Rahmen (ohne Farben fuer Spur und Punkte) und ein Kasten
 * "Wo es bei dir von der Situation abhaengt" mit rohen Antworttexten - beides entfaellt, die Inhalte stecken jetzt in den
 * Kacheln. Der vollstaendige Bericht bleibt unter "Details & Methodik" und auf der eigenen Berichtsseite.
 *
 * Dieselbe Auswertung wie ueberall (`narrative.ts`); hier wird nichts neu gerechnet und nichts gedeutet.
 */
export function WorkstyleProfileSummary({ profile, locale = "de" }: { profile: ProductProfile; locale?: AppLocale }) {
  if (!validProductProfile(profile)) return null;
  const narratives = individualNarratives(profile, locale);

  return (
    <div className="ws-report space-y-5" lang={locale}>
      <WorkstyleGlance
        locale={locale}
        people={[{ id: profile.person_id, name: reportText(locale, "Du", "You"), profile }]}
        title={reportText(locale, "Deine Arbeitsweise auf einen Blick", "Your workstyle at a glance")}
        columns={2}
        hideNote
        hideTitle
        headingId="profile-ws-glance"
        details={individualTileDetails({ profile, locale, other: false, narratives })}
      />

      <details className="ws-details rp-how">
        <summary>{reportText(locale, "Was das bedeuten kann", "What this can mean")}</summary>
        <p>
          {reportText(
            locale,
            "Jeder Punkt ist eine Situation aus dem Fragebogen. Liegen die Punkte beieinander, geht deine Richtung durchgehend dorthin; liegen sie verstreut, kommt es auf die Situation an. Links und rechts sind gleichwertig. Unter „Mehr dazu“ steht je Bereich, was das für dich und für ein Team heißen kann.",
            "Each dot is one situation from the questionnaire. When the dots sit together, your direction is consistent; when they are spread out, it depends on the situation. Neither end is better. Under “More” you find what each area can mean for you and for a team.",
          )}
        </p>
      </details>
    </div>
  );
}
