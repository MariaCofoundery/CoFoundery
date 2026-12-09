import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Rueckmeldung aus dem Probelauf (03.12.2026): Eine Person fand das Wertemodul nur ueber Umwege. Es muss immer und bequem zu finden sein -
 * in Ich, in Wir, auf der Werte-Seite des Teams und auf der Startseite. Diese Datei haelt die vier Wege fest.
 */
const read = (path: string) => readFileSync(path, "utf8");

test("Align-Uebersicht: Werte stehen in Ich UND in Wir, mit dem eigenen Stand - zaehlen aber nicht fuer „fertig“", () => {
  const overview = read("src/features/align/AlignOverview.tsx");
  assert.match(overview, /ownRows\.push\(\{\s*key: "values"[\s\S]*?href: "\/me\/profile\/werte"/);
  assert.match(overview, /key: "values",\s*name: t\("parts\.values"\),\s*href: `\$\{teamBase\}\/werte`,\s*status:/);
  assert.doesNotMatch(read("src/features/align/alignModel.ts"), /ALIGN_PART_KEYS[^\n]*"values"/);
});

test("Team-Seite Werte: ohne eigene Werte ein deutlicher Knopf zum Eintragen, ohne Freigabe einer zum Teilen", () => {
  const page = read("src/app/(product)/teams/[teamId]/werte/page.tsx");
  assert.match(page, /getOwnValues\(supabase\)/);
  assert.match(page, /ownState !== "shared"/);
  assert.match(page, /href=\{ownState === "missing" \? "\/me\/profile\/werte" : "\/me\/profile\/werte#teilen"\}/);
});

test("Startseite: Hinweis nur im Team, nur ohne eigene Werte, nicht doppelt zur Programmliste", () => {
  const dashboard = read("src/app/(product)/dashboard/page.tsx");
  assert.match(dashboard, /showValuesHint = selectedTeam !== null && ownValues !== null && ownValues\.values\.length === 0 && !programListsValues/);
  assert.match(dashboard, /\{showValuesHint \? <DashboardValuesHint \/> : null\}/);
  assert.match(read("src/features/values/DashboardValuesHint.tsx"), /href="\/me\/profile\/werte"/);
});

test("Texte in beiden Sprachen vorhanden", () => {
  for (const locale of ["de", "en"]) {
    const profile = JSON.parse(read(`messages/${locale}/profile.json`)).values;
    const teams = JSON.parse(read(`messages/${locale}/teams.json`)).values;
    const align = JSON.parse(read(`messages/${locale}/align.json`)).overview.status;
    for (const key of ["hintTitle", "hintText", "hintCta"]) assert.ok(profile[key], `${locale} profile.values.${key}`);
    for (const key of ["ownMissingTitle", "ownMissingText", "ownMissingCta", "ownNotSharedTitle", "ownNotSharedText", "ownNotSharedCta"]) assert.ok(teams[key], `${locale} teams.values.${key}`);
    for (const key of ["valuesSaved", "valuesOpen", "valuesShared", "valuesNotShared"]) assert.ok(align[key], `${locale} align.status.${key}`);
  }
});
