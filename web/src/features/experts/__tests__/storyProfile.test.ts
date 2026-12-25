import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BACKGROUND_KEYS, STORY_KEYS, STORY_LIMITS, storyChecklist } from "@/features/experts/story";

// Etappe B (25.12.2026 mit Maria): ein schoenes Profil fuer die Fachleute - Steckbrief, Live-Vorschau, "Was noch fehlt".
// Im Branding der App, nicht des PDFs. Keine Noten, keine Prozent, keine Merkmale wie Geschlecht, Herkunft oder Alter.

const source = (path: string) => readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8");
const migration = readFileSync(new URL("../../../../../supabase/migrations/20270708120000_expert_profile_story.sql", import.meta.url), "utf8");
const de = JSON.parse(source("messages/de/advisor.json")).offer;
const en = JSON.parse(source("messages/en/advisor.json")).offer;

const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const sqlCode = (text: string) => text.replace(/^\s*--.*$/gm, "");

const empty = { headline: null, intro: null, about: null, education: null, training: null, experience: null, approach: null, quote: null };

test("die Grenzen im Code sind dieselben wie in der Datenbank", () => {
  const columns: Record<string, string> = {
    headline: "headline", intro: "intro", about: "about", education: "background_education", training: "background_training",
    experience: "background_experience", approach: "background_approach", quote: "quote",
  };
  for (const key of STORY_KEYS) {
    assert.match(migration, new RegExp(`coalesce\\(char_length\\(${columns[key]}\\), 0\\) <= ${STORY_LIMITS[key]}\\b`), key);
  }
});

test("Was noch fehlt: offene Punkte statt Prozent, Pakete erst ab Stufe 3", () => {
  const base = { story: empty, photo: false, officeHours: false, hasLivePackage: false };
  assert.deepEqual(storyChecklist({ ...base, tier: 2 }).map((entry) => entry.item), ["photo", "headline", "intro", "about", "background", "officeHours"]);
  assert.equal(storyChecklist({ ...base, tier: 3 }).at(-1)?.item, "packages");
  const one = storyChecklist({ ...base, tier: 2, story: { ...empty, approach: "ruhig" } });
  assert.equal(one.find((entry) => entry.item === "background")?.done, true, "eine Zeile bei Was ich mitbringe reicht");
  assert.equal(storyChecklist({ ...base, tier: 2, story: null }).every((entry) => !entry.done), true);

  const editor = source("src/app/(product)/advisor/anbieten/profil/page.tsx");
  assert.match(editor, /storyChecklist\(/);
  assert.doesNotMatch(editor, /%|percent|progress/iu, "kein Fortschrittsbalken");
});

test("Editor: Steckbrief zuerst, alle Felder mit Grenze, Live-Vorschau liest nur mit", () => {
  const editor = source("src/app/(product)/advisor/anbieten/profil/page.tsx");
  assert.ok(editor.indexOf("data-expert-story-fields") < editor.indexOf('name="topics"'), "Steckbrief vor den Themenfeldern");
  for (const key of ["headline", "intro", "about", "quote"]) assert.match(editor, new RegExp(`name="${key}" maxLength=\\{STORY_LIMITS\\.${key}\\}`), key);
  assert.match(editor, /BACKGROUND_KEYS\.map\(\(key\) =>[\s\S]*?name=\{key\}[\s\S]*?maxLength=\{STORY_LIMITS\[key\]\}/);
  const preview = source("src/features/experts/ExpertStoryPreview.tsx");
  assert.match(preview, /^"use client";/);
  assert.doesNotMatch(preview, /fetch\(|submit\(|requestSubmit|localStorage/, "die Vorschau speichert und sendet nichts");
  const actions = source("src/features/experts/profileActions.ts");
  assert.ok(actions.indexOf('"save_my_expert_profile"') < actions.indexOf('"save_my_expert_story"'), "erst die Profilzeile, dann der Steckbrief");
});

test("Profil: Markenflaeche einmal, Team von Made2Found offen, Haupt-Knopf am Telefon unten, keine Zahlen ueber Menschen", () => {
  const page = source("src/app/(product)/fachleute/[userId]/page.tsx");
  assert.equal(page.match(/NIGHT_PANEL\}/g)?.length, 1, "hoechstens eine Markenflaeche je Seite");
  assert.match(page, /profile\.platformTeam \? \(/);
  assert.match(page, /data-expert-sticky-action/);
  assert.match(page, /min-\[700px\]:hidden/, "nur am Telefon, ueber der Reiterleiste");
  assert.match(page, /BACKGROUND_KEYS\.flatMap/);
  assert.match(page, /<details className="group mt-3">/, "Pakete kompakt, Einzelheiten zum Aufklappen");
  assert.doesNotMatch(code(page), /average|Durchschnitt|stars|Sterne|rating/iu);
  for (const key of BACKGROUND_KEYS) assert.ok(de.profile.background[key] && en.profile.background[key], key);
});

test("Datenbank: eigener Speicherweg, nur ab Stufe 2, Anonyme nie; Team-Kennzeichen kommt aus platform_admins", () => {
  assert.match(migration, /v_uid uuid := public\.expert_require_writer\(2::smallint\);/);
  assert.match(migration, /revoke all on function public\.save_my_expert_story\([^)]*\) from public, anon;/);
  assert.match(migration, /'platform_team', exists \(select 1 from public\.platform_admins a where a\.user_id = p_user\)/);
  assert.doesNotMatch(sqlCode(migration).match(/add column if not exists \w+/g)?.join(" ") ?? "", /gender|geschlecht|herkunft|origin|birth|age\b/iu);
});

test("Texte: beide Sprachen, Haltung freiwillig", () => {
  for (const key of ["storyTitle", "storyIntro", "headlineLabel", "introLabel", "aboutLabel", "quoteLabel", "checklistTitle", "checklistDone"]) {
    assert.ok(de.profile[key] && en.profile[key], key);
  }
  assert.match(de.profile.storyIntro, /freiwillig/);
  assert.equal(Object.keys(de.profile.checklist).sort().join(), Object.keys(en.profile.checklist).sort().join());
  assert.ok(de.expertProfile.teamBadge && en.expertProfile.teamBadge);
});
