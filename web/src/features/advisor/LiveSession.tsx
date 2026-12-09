import { getTranslations } from "next-intl/server";
import { LiveSessionPanel, type LiveCopy } from "@/features/advisor/LiveSessionPanel";
import { FOUNDER_SETUP_ITEM_KEYS } from "@/features/teams/founderSetupCatalog";

/**
 * Der Knopf „Notiz & Hinweis“ im Team-Arbeitsplatz der Begleitung (09.12.2026): steht auf jeder Seite des Teams, solange das Programm aktiv ist.
 * Themen der Notiz sind die Auswertungen; Hinweise gibt es nur, wenn das Programm das Founder Setup sehen darf (dieselbe Regel wie auf der Setup-Seite).
 */
/** Texte und Setup-Themen fuer Notiz und Hinweis - gemeinsam fuer den Knopf auf jeder Seite und die Werkzeuge im Durchgang. */
export async function getLiveTools(views: readonly string[]): Promise<{ copy: LiveCopy; hintItems: { key: string; label: string }[] | null }> {
  const [t, tSetup] = await Promise.all([getTranslations("advisor.programTeams.live"), getTranslations("teams.setup")]);
  const hintItems = views.includes("setup") ? FOUNDER_SETUP_ITEM_KEYS.map((key) => ({ key, label: tSetup(`items.${key}.title`) })) : null;
  const copy: LiveCopy = {
    open: t("open"), close: t("close"), title: t("title"), tabNote: t("tabNote"), tabHint: t("tabHint"),
    noteTopic: t("noteTopic"), noteTopicNone: t("noteTopicNone"), noteLabel: t("noteLabel"), notePlaceholder: t("notePlaceholder"), noteSave: t("noteSave"), notePrivate: t("notePrivate"), noteSaved: t("noteSaved"),
    hintItem: t("hintItem"), hintLabel: t("hintLabel"), hintPlaceholder: t("hintPlaceholder"), hintSend: t("hintSend"), hintInfo: t("hintInfo"), hintSent: t("hintSent"), hintUnavailable: t("hintUnavailable"),
    saving: t("saving"),
    visLabel: t("visLabel"), visMe: t("visMe"), visOrg: t("visOrg"), visTeam: t("visTeam"), visTeamInfo: t("visTeamInfo"),
    errors: { invalid: t("errors.invalid"), not_authenticated: t("errors.not_authenticated"), forbidden: t("errors.forbidden"), too_long: t("errors.too_long"), failed: t("errors.failed") },
  };
  return { copy, hintItems };
}

export async function LiveSession({ programId, views, active }: { programId: string; views: readonly string[]; active: boolean }) {
  if (!active) return null;
  const [{ copy, hintItems }, tTabs] = await Promise.all([getLiveTools(views), getTranslations("advisor.programTeams.tabs")]);
  const topics = ["overview", "team_compare", "venture_compare", "setup", "people"].filter((key) => key === "overview" || key === "people" || views.includes(key)).map((key) => ({ value: tTabs(key), label: tTabs(key) }));
  return <LiveSessionPanel programId={programId} topics={topics} hintItems={hintItems} copy={copy} />;
}
