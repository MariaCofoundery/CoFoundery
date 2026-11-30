import Link from "next/link";
import type { AppLocale } from "@/i18n/config";
import { reportText } from "@/features/reporting/workstyle/display";

/**
 * Der Hinweis über jedem Beispielbericht: erfundene Personen, nichts davon echt - und der Weg zurück zu den eigenen Angaben.
 * Steht nicht im Druck; damit ein gedrucktes Beispiel nicht mit einem echten Bericht verwechselt wird, trägt das Vorhaben-Beispiel im Druck eine eigene Zeile, und die Langberichte nennen die erfundenen Personen auf dem Deckblatt.
 */
export function ExampleBanner({ kind, locale }: { kind: "team" | "own" | "venture"; locale: AppLocale }) {
  const r = (de: string, en: string) => reportText(locale, de, en);
  return (
    <>
    {kind === "venture" ? (
      <p className="mb-3 hidden text-sm font-semibold text-slate-700 print:block">{r("Beispiel – erfundene Personen (Anna, Ben, Carla)", "Example – made-up people (Anna, Ben, Carla)")}</p>
    ) : null}
    <div role="note" className="no-print mb-4 rounded-2xl border border-[#cfe8f0] bg-[#f1fafc] px-5 py-4 text-sm leading-6 text-slate-800">
      <p className="font-semibold text-[#0b1f3a]">{r("Beispiel – erfundene Personen", "Example – made-up people")}</p>
      <p className="mt-1">
        {kind === "venture"
          ? r("So sieht der Vergleich eurer Angaben zum Vorhaben aus, wenn alle abgegeben und mit dem Team geteilt haben: Wo ihr euch einig seid, was ihr vorher klären solltet und wo ihr nur verschieden seid. Anna, Ben und Carla gibt es nicht.", "This is what the comparison of your venture answers looks like once everyone has submitted and shared: where you agree, what you should clarify first and where you simply differ. Anna, Ben and Carla do not exist.")
          : kind === "team"
          ? r("So sieht der Bericht eures Teams aus, wenn alle ihre Angaben gemacht und mit dem Team geteilt haben. Anna, Ben und Carla gibt es nicht; nichts davon ist echt und nichts ist ein Maßstab.", "This is what your team's report looks like once everyone has made their entries and shared them with the team. Anna, Ben and Carla do not exist; nothing here is real and nothing is a benchmark.")
          : r("So sieht dein Bericht aus, wenn du deine Angaben gemacht hast. Anna gibt es nicht; nichts davon ist echt und nichts ist ein Maßstab.", "This is what your report looks like once you have made your entries. Anna does not exist; nothing here is real and nothing is a benchmark.")}
      </p>
      <p className="mt-2 flex flex-wrap gap-x-4">
        <Link href="/align" className="font-semibold text-violet-800 underline-offset-4 hover:underline">{r("Zurück zu Align", "Back to Align")}</Link>
        <Link href={kind === "own" ? "/align/beispiel/team" : "/align/beispiel/ich"} className="font-semibold text-violet-800 underline-offset-4 hover:underline">
          {kind === "own" ? r("Beispiel für ein Team ansehen", "See the example for a team") : r("Beispiel für eine Person ansehen", "See the example for a person")}
        </Link>
      </p>
    </div>
    </>
  );
}
