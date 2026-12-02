import type { ProgramView } from "@/features/advisor/programViews";

/** Welche Kapitel des ausfuehrlichen Berichts die Begleitung sieht: nur Bereiche auf der Liste des Programms (02.12.2026). */
export type ProgramLongReportChapters = {
  components: boolean;
  strengths: boolean;
  values: boolean;
  venture: boolean;
  setup: boolean;
};

export function programLongReportChapters(views: readonly ProgramView[]): ProgramLongReportChapters {
  const has = (view: ProgramView) => views.includes(view);
  return {
    components: has("capability"),
    strengths: has("strengths") || has("direction"),
    values: has("values"),
    venture: has("venture_compare"),
    setup: has("setup"),
  };
}
