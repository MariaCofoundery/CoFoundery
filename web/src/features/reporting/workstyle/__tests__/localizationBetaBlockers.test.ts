import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { getItemsV22 } from "@/features/instruments/align/registries";
import { alignmentDisplayEntry, alignmentDisplayText } from "@/features/instruments/align/display";
import { readAnswer } from "@/features/instruments/v21/readoutV21";

const source = (path: string) => readFileSync(path, "utf8");
const german = /[äöüßÄÖÜ]|\b(?:oder|noch|von|zum|zur|wird|werden|sind|bitte|Deine|Dein|Euer|Eure|Antworten|Bereich|keine|nicht|möchte|Frage|Fragen|Vorgehen|Erfahrung|Verantwortung|Vorhaben|Anliegen)\b/;

test("P0-01/02/03/04/05/06: real EN components render reports, entry and all answer formats without German P0 copy", () => {
  const out = execFileSync(process.execPath, ["scripts/localization-p0-render.cjs"], {encoding:"utf8",maxBuffer:4*1024*1024});
  assert.match(out, /EN entry, all Founder\/Venture field formats passed/);
  // Der Forschungsteil (mit eigener Einwilligung) ist seit 28.12.2026 entfernt und wird nicht mehr gerendert.
  assert.doesNotMatch(out, /Research consent/);
});

test("P0-01/02: profile, advisor, individual/team and print callers explicitly pass request locale", () => {
  for (const page of [
    // Die Profilseite bettet den Bericht seit 30.11.2026 nicht mehr ein (eigene Seite /me/profile/workstyle, unten mitgeprueft).
    "src/app/me/profile/print/page.tsx",
    "src/app/me/profile/workstyle/page.tsx", "src/app/(product)/advisor/person/[userId]/page.tsx",
    "src/app/(product)/teams/[teamId]/workstyle/page.tsx",
  ]) assert.match(source(page), /<(?:IndividualWorkstyle|TeamWorkstyleReport) locale=\{(?:locale|displayLocale|await getDisplayLocale\(\))\}/, page);
  for (const page of ["src/app/me/profile/workstyle/page.tsx","src/app/(product)/teams/[teamId]/workstyle/page.tsx"])
    assert.doesNotMatch(source(page), /t\("germanOnly"\)/);
});

test("P0-04/06: user text and raw answer values remain unchanged in EN", () => {
  const item = getItemsV22("venture_alignment").find(i=>i.answerFormat === "structured_text")!;
  assert.ok(item);
  const entry = readAnswer({blockId:item.itemId,value:{text:"Mein eigener deutscher Text bleibt erhalten."}}, [], item)!;
  const before = structuredClone(entry);
  const en = alignmentDisplayEntry(entry, "en");
  assert.deepEqual(entry,before);
  assert.deepEqual(en.value,before.value);
  assert.notEqual(en.prompt,entry.prompt);
  assert.doesNotMatch(en.prompt,german);
  assert.equal(alignmentDisplayText("Meine persönliche Notiz", "en"), "Meine persönliche Notiz");
});

test("P0-04: partner interpolation localizes the owned template and preserves the name", () => {
  // Phase 1.1: keine aktuelle Frage traegt mehr [Name] (R02 ohne Namen). Die
  // Ersetzung im Katalog bleibt fuer die fruehere Fassung lesbar.
  assert.equal(getItemsV22("venture_alignment").filter(i=>i.prompt.includes("[Name]")).length, 0);
  const template = "Wie viele Stunden pro Woche erwartest du in den nächsten zwölf Wochen ungefähr von [Name]?";
  const translated = alignmentDisplayText(template.replace("[Name]","Jörg Müller"),"en");
  assert.ok(translated.includes("Jörg Müller"));
  assert.equal(translated,alignmentDisplayText(template,"en").replace("[Name]","Jörg Müller"));
  const r02 = getItemsV22("venture_alignment").find(i=>i.itemId==="R02")!;
  assert.notEqual(alignmentDisplayText(r02.prompt,"en"), r02.prompt, "R02 hat keine EN-Fassung");
});

test("P0-06: removed-boundary system fallback is EN while boundary notes stay original", () => {
  const item = getItemsV22("venture_alignment")[0];
  const base = readAnswer({blockId:item.itemId,missingCode:item.missing[0].code}, [], item)!;
  const entry = {...base, missing:null, value:{kind:"perEntry" as const,entries:[
    {about:"zu einer Grenze, die es nicht mehr gibt",text:"Meine Antwort"},
    {about:"Meine eigene Grenze",text:"Mein eigener Text"},
  ]}};
  const translated = alignmentDisplayEntry(entry,"en");
  assert.deepEqual(translated.value,{kind:"perEntry",entries:[
    {about:"About a boundary that has been removed",text:"Meine Antwort"},
    {about:"Meine eigene Grenze",text:"Mein eigener Text"},
  ]});
  assert.equal(entry.value.entries[0].about,"zu einer Grenze, die es nicht mehr gibt");
});

test("P0-04/06: every German-keyed t() literal in the v21 answer components has an EN catalog entry", () => {
  // These components translate by German source text and fall back to German
  // silently. A reworded literal (e.g. the venture placeholder after the
  // rebrand) must fail here instead of showing German in EN.
  const files = ["src/features/instruments/v21/AnswerFieldV21.tsx"];
  let count = 0;
  for (const file of files) {
    for (const match of source(file).matchAll(/\bt\("((?:[^"\\]|\\.)*)"\)/g)) {
      const literal = JSON.parse(`"${match[1]}"`) as string;
      count += 1;
      assert.notEqual(alignmentDisplayText(literal, "en"), literal, `${file}: ${literal}`);
    }
  }
  assert.ok(count >= 20, "the literal scan still finds the component copy");
});

test("P0-03: the ALIGN entry page title follows the request locale", () => {
  const page = source("src/app/(product)/research/workstyle-pretest/page.tsx");
  assert.match(page, /export async function generateMetadata\(\): Promise<Metadata> \{\s*const t = await getTranslations\("report\.workstyle"\);\s*return \{ title: t\("individualTitle"\), robots: \{ index: false, follow: false \}, referrer: "no-referrer" \};/);
  assert.doesNotMatch(page, /export const metadata\b/);
  assert.doesNotMatch(page, /title: "/);
  const title = (locale: string) => JSON.parse(source(`messages/${locale}/report.json`)).workstyle.individualTitle;
  assert.equal(title("de"), "Wie du arbeitest");
  assert.equal(title("en"), "How you work");
  assert.doesNotMatch(title("en"), german);
});
