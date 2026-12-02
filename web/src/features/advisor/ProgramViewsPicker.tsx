import { getTranslations } from "next-intl/server";
import { OPTIONAL_ONLY_VIEWS, PERSON_VIEWS, TEAM_VIEWS } from "@/features/advisor/programViews";

/**
 * Die Ankreuzliste: was das Programm von seinen Teams sehen will. Alles ist vorbelegt und einzeln abwählbar; genau diese Liste sehen die
 * Gründerinnen und Gründer beim Beitritt. Mindestens ein Bereich bleibt, sonst weist die Datenbank den Aufruf ab (`program_views_empty`).
 */
export async function ProgramViewsPicker({ idPrefix }: { idPrefix: string }) {
  const t = await getTranslations("advisor.teamProgram.views");
  const groups = [
    { id: "person", title: t("personTitle"), keys: PERSON_VIEWS },
    { id: "team", title: t("teamTitle"), keys: TEAM_VIEWS },
  ] as const;
  return (
    <fieldset className="grid gap-3">
      <legend className="text-sm font-semibold text-slate-900">{t("legend")}</legend>
      <p className="text-xs leading-5 text-slate-500">{t("hint")}</p>
      {/* Zweck (01.12.2026, Report 4): nicht fuer die Auswahl (Aufnahme, Geld); die Teams lesen dasselbe in ProgramViewsNotice. */}
      <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600" data-program-views-purpose>{t("purpose")}</p>
      {groups.map((group) => (
        <div key={group.id} className="grid gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-violet-700">{group.title}</p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {group.keys.map((key) => (
              <label key={key} htmlFor={`${idPrefix}-${key}`} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2">
                <input id={`${idPrefix}-${key}`} type="checkbox" name="views" value={key} defaultChecked={!OPTIONAL_ONLY_VIEWS.includes(key)} className="mt-1 h-4 w-4 flex-none" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900">{t(`items.${key}.title`)}</span>
                  <span className="block text-xs leading-5 text-slate-500">{t(`items.${key}.hint`)}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
