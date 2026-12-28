import { getRequestLocale } from "@/i18n/getLocale";
import { alignmentDisplayText, alignmentOptionText, alignmentSectionTitle } from "@/features/instruments/align/display";
import { getTranslations } from "next-intl/server";

import type { ReadoutEntry } from "@/features/instruments/v21/readoutV21";
import { workMapGroups } from "@/features/instruments/align/mapRows";
import {
  WORK_PROFILE_ITEM_IDS,
  themeOfItem,
} from "@/features/instruments/align/workProfileSynthesis";

/**
 * Die Übersichtsbilder - und was sie ausdrücklich NICHT sind.
 *
 * ---------------------------------------------------------------------------
 * HIER WIRD NICHTS ZUSAMMENGERECHNET
 * ---------------------------------------------------------------------------
 *
 * Die MVP-Spezifikation wollte `mean(A01, A02)` und „4.4 / 5“. Die
 * Master-Arbeitsfassung verbietet in §8.1 genau das: „geordnete Kategorien
 * dürfen intern codiert, aber nicht automatisch als psychologische Messwerte
 * ausgegeben werden“. Maria am 29.09.2026: „keine Zahlen. Im Report. Die sind
 * irreführend.“
 *
 * Also: ein Punkt je Antwort, an der Stelle, die die Person gewählt hat. Kein
 * Abschnittswert, kein Mittelwert, keine Zahl neben dem Bild. Was hier steht,
 * ist die Antwort selbst - nur nebeneinander statt untereinander.
 *
 * Der Unterschied ist nicht kosmetisch. Ein Abschnittswert behauptet, dass die
 * Fragen eines Abschnitts dasselbe messen und sich verrechnen lassen. Dafür
 * gibt es hier weder eine Normstichprobe noch bestätigte Faktoren.
 *
 * ---------------------------------------------------------------------------
 * NUR GEORDNETE ANTWORTEN BEKOMMEN EINE STELLE
 * ---------------------------------------------------------------------------
 *
 * Eine Handlungswahl („wann sprichst du einen Einwand an“) hat keine
 * Reihenfolge. Sie auf eine Achse zu setzen wäre eine Behauptung über Nähe,
 * die es nicht gibt. Diese Fragen stehen im Bild nicht - sie stehen in der
 * Liste darunter, wo sie hingehören.
 *
 * ---------------------------------------------------------------------------
 * KEIN ROT, KEIN GRÜN
 * ---------------------------------------------------------------------------
 *
 * Ein Unterschied ist kein Fehler. Farbe, die das eine gut und das andere
 * schlecht nennt, entscheidet etwas, das den beiden gehört.
 */

const SCHRITTE = "flex items-center gap-1";

function Punktreihe({ position, of }: { position: number; of: number }) {
  return (
    <span className={SCHRITTE} aria-hidden="true">
      {Array.from({ length: of }, (_, index) => (
        <span
          key={index}
          className={`h-2 w-2 rounded-full ${
            index + 1 === position ? "bg-slate-900" : "bg-slate-200"
          }`}
        />
      ))}
    </span>
  );
}

/**
 * Das eigene Arbeitsprofil auf einen Blick.
 *
 * ---------------------------------------------------------------------------
 * JEDE ZEILE SAGT, WORAUF SIE ANTWORTET - SEIT DEM 01.10.2026
 * ---------------------------------------------------------------------------
 *
 * Vorher stand je Zeile nur die gewaehlte Stufe: eine Punktreihe und daneben
 * „haeufig". Welche Frage das war, stand in der Liste darunter - und damit war
 * das Bild ohne die Liste nicht zu lesen. Drei Zeilen mit „eher wahrscheinlich"
 * untereinander sagen nichts, solange nicht dabeisteht, worueber.
 *
 * Jetzt traegt jede Zeile eine kurze Beschriftung. Nicht die ganze Frage: Die
 * steht weiterhin an der Zeile (`title`) und ausgeschrieben in der Liste. Die
 * Beschriftung muss nur eindeutig genug sein, dass man das Bild versteht, ohne
 * etwas aufzuklappen.
 *
 * NUR FUER DAS ARBEITSPROFIL. Der Vorhaben-Bogen hat keine solchen
 * Beschriftungen; dort bleibt die Zeile, wie sie war. Deshalb wird je Frage
 * nachgesehen, statt eine Beschriftung zu erzwingen.
 *
 * UND DIE UEBERSCHRIFT IST DIE DES MENSCHEN. Die Registratur heisst weiterhin
 * „A – Analytische Pruefung"; darueber steht „Entscheidungen abwaegen". Zwei
 * Namen fuer dieselbe Sache, und der technische bleibt, wo er hingehoert.
 *
 * ---------------------------------------------------------------------------
 * IM DRUCK DICHTER - MIT DENSELBEN DATEN (`density="print"`, Phase 6)
 * ---------------------------------------------------------------------------
 *
 * Mit dreizehn beschrifteten Zeilen brauchte die Karte im Druck fast eine
 * ganze A4-Seite (976 px). Weggelassen wird dafuer nichts: dieselben Zeilen,
 * dieselben Kurzlabels, dieselbe Punktreihe, dieselbe Antwort, und weiterhin
 * keine Zahl und kein Mittelwert. Nur die Abstaende sind kleiner, und die
 * Themen stehen in zwei Spalten nebeneinander - ein Thema bricht nie ueber
 * zwei Spalten. Auf dem Bildschirm bleibt die Karte einspaltig und
 * grosszuegig; unter 640 px auch die Druckansicht.
 */
export async function WorkMap({
  sections,
  density = "screen",
}: {
  sections: { section: string; entries: ReadoutEntry[] }[];
  density?: "screen" | "print";
}) {
  // Welche Antwort eine Stelle bekommt, entscheidet mapRows.ts - dort ist es
  // geprueft. Hier wird nur gezeichnet.
  const locale = await getRequestLocale();
  const copy = (text: string) => alignmentDisplayText(text, locale);
  const gruppen = workMapGroups(sections);

  // Ohne geordnete Antworten gibt es kein Bild. Ein leerer Rahmen mit
  // Ueberschrift saehe aus, als fehlte etwas.
  if (gruppen.length === 0) return null;

  const t = await getTranslations("alignment.maps");
  const tSyn = await getTranslations("alignment.synthesis");
  const kurz = (itemId: string) =>
    WORK_PROFILE_ITEM_IDS.has(itemId) ? tSyn(`shortLabels.${itemId}`) : null;
  const themenname = (itemId: string) => {
    const theme = themeOfItem(itemId);
    return theme ? tSyn(`themes.${theme}.title`) : null;
  };

  const dicht = density === "print";

  return (
    <section className={`rounded-2xl border border-slate-200 bg-white ${dicht ? "p-4" : "p-5"}`}>
      <h2 className="text-base font-semibold text-slate-900">{t("workTitle")}</h2>
      <p className="mt-1 text-sm text-slate-600">{t("workIntro")}</p>

      <div className={dicht ? "mt-3 gap-x-6 sm:columns-2" : "mt-5 space-y-5"}>
        {gruppen.map((group) => (
          <div key={copy(group.section)} className={dicht ? "mb-3 break-inside-avoid" : undefined}>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              {themenname(group.rows[0]?.itemId ?? "") ?? alignmentSectionTitle(group.section, locale)}
            </p>
            <ul className={dicht ? "mt-1 space-y-1" : "mt-2 space-y-2.5"}>
              {group.rows.map((row) => {
                const beschriftung = kurz(row.itemId);
                return (
                  <li key={row.itemId} title={copy(row.prompt)}>
                    {beschriftung ? (
                      <p className={`text-xs text-slate-600 ${dicht ? "leading-4" : "leading-5"}`}>{beschriftung}</p>
                    ) : null}
                    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${beschriftung && !dicht ? "mt-0.5" : ""}`}>
                      <Punktreihe position={row.ordinal.position} of={row.ordinal.of} />
                      <span className={dicht ? "text-xs leading-4 text-slate-900" : "text-sm text-slate-900"}>{alignmentOptionText(row.prompt, row.ordinal.label, locale)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
