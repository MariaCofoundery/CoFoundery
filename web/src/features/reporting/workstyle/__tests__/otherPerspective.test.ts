import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ICH_V5_OTHER, ICH_V5_OTHER_EN, LESS_DEFINITE_OTHER, PREFERENCES_OTHER, PREFERENCES_OTHER_EN, fillName, shortNameFor } from "@/features/reporting/workstyle/reportCopyV5Other";

/**
 * Personenseite der Begleitung in der dritten Person (05.12.2026, https://claude.ai/artifact/DMyhN719kriK3D2YyvPay9): Beschreibungen mit
 * Vornamen und ohne „er“/„sie“, die Frage bleibt in der Du-Form („Eine Frage an …“). Dazu „von Fachleuten geprüft“ durch eine wahre Aussage
 * ersetzt (eine Pruefung ist nicht zugesagt; deshalb nie „noch nicht geprueft“).
 */
const AREAS = ["EVI", "EXP", "EL", "VOICE", "AMB", "ORG"] as const;
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const allTexts = (copy: typeof ICH_V5_OTHER) =>
  AREAS.flatMap((a) => {
    const c = copy[a];
    return [...Object.values(c.short), ...Object.values(c.direction), ...Object.values(c.mixedBy), ...Object.values(c.bands), ...(c.clearer ? Object.values(c.clearer) : []), ...(c.note ? [c.note] : [])];
  });

test("Dritte Person: keine Du-Form, kein „er“/„sie“, kein „sein“/„ihr“ für die Person", () => {
  for (const text of allTexts(ICH_V5_OTHER)) {
    assert.doesNotMatch(text, /\b(du|dich|dir|dein|deine|deiner|deinen)\b/i, text);
    assert.doesNotMatch(text, /\b(er|seine[mnrs]?|ihre[mnrs]?)\b/, text);
  }
  for (const text of allTexts(ICH_V5_OTHER_EN)) {
    assert.doesNotMatch(text, /\b(you|your|he|she|his|her)\b/i, text);
  }
  for (const p of [...Object.values(PREFERENCES_OTHER), ...Object.values(PREFERENCES_OTHER_EN)]) {
    for (const text of [p.A, p.B]) assert.doesNotMatch(text, /\b(du|dich|dir|dein|you|your|he|she|his|her)\b/i, text);
  }
});

test("Jeder Bereich hat alle Fälle in beiden Sprachen, mit Namen", () => {
  for (const copy of [ICH_V5_OTHER, ICH_V5_OTHER_EN]) {
    for (const a of AREAS) {
      const c = copy[a];
      for (const band of ["upper", "lower"] as const) {
        assert.match(c.short[band], /\{name\}/, `${a} short ${band}`);
        assert.match(c.direction[band], /\{name\}/, `${a} direction ${band}`);
        assert.match(c.bands[band], /\{name\}/, `${a} bands ${band}`);
      }
      for (const v of ["both", "upper", "lower"] as const) assert.match(c.mixedBy[v], /\{name\}/, `${a} mixed ${v}`);
    }
    assert.ok(copy.EXP.clearer && copy.AMB.clearer && copy.AMB.note);
  }
  assert.equal(fillName(ICH_V5_OTHER.EVI.short.lower, "Ben"), "Ben lässt eine erste Einschätzung eher stehen.");
  assert.equal(fillName(ICH_V5_OTHER.VOICE.mixedBy.both, "Ben"), "Ben spricht manches gleich an und wartet bei anderem lieber erst mal ab.");
  assert.equal(fillName(ICH_V5_OTHER.ORG.mixedBy.both, "Ben"), "Ben hält mal eher Kurs und passt den Plan mal ziemlich schnell an, je nachdem, worum es gerade geht.");
  assert.match(LESS_DEFINITE_OTHER.de, /^Nur in einer Situation ist \{name\} weniger eindeutig: \{sit\}\.$/);
});

test("Vorname, bei gleichen Vornamen im Team der volle Name", () => {
  assert.equal(shortNameFor("Ben Testfounder", ["Nora Testerin", "Ben Testfounder", "Carla Testfounderin"]), "Ben");
  assert.equal(shortNameFor("Ben Schmidt", ["Ben Schmidt", "Ben Meier"]), "Ben Schmidt");
  assert.equal(shortNameFor("Ben"), "Ben");
});

test("Einbau: Ansicht für andere in der dritten Person, Frage in der Du-Form, kein Hinweis „an … gerichtet“", () => {
  const view = code("src/features/reporting/workstyle/IndividualWorkstyle.tsx");
  assert.doesNotMatch(view, /gerichtet formuliert|address .* directly/);
  assert.match(view, /individualNarratives\(profile, locale, reader\)/);
  assert.match(view, /sentences=\{sentences\}/);
  assert.match(view, /Eine Frage an \$\{reader\?\.name \?\? name\}/);
  assert.match(view, /const question = questionForYou\(profile, locale\);/, "die Frage bleibt in der Du-Form");
  assert.match(view, /<WorkstyleSignature [^>]*other=\{other\}/);
  const narrative = code("src/features/reporting/workstyle/narrative.ts");
  assert.match(narrative, /export function areaNarrative\(profile: ProductProfile, area: AreaKey, locale: AppLocale = "de", other\?: OtherReader\)/);
  assert.match(narrative, /export function glanceSentence\(profile: ProductProfile, area: AreaKey, locale: AppLocale = "de", other\?: OtherReader\)/);
  assert.match(code("src/features/reporting/workstyle/individualTileDetails.tsx"), /glanceSentence\(profile, area\.key, locale, reader\)/);
  assert.match(code("src/app/(product)/advisor/teams/[programId]/person/[userId]/page.tsx"), /shortName=\{shortNameFor\(name, checklist\.members\.map\(\(m\) => m\.name\)\)\}/);
});

test("„Von Fachleuten geprüft“ ist überall ersetzt, ohne Prüfung anzukündigen", () => {
  for (const locale of ["de", "en"]) {
    const all = readFileSync(`messages/${locale}/advisor.json`, "utf8") + readFileSync(`messages/${locale}/emotional.json`, "utf8");
    assert.doesNotMatch(all, /werden gerade (noch )?von Fachleuten geprüft|experts are reviewing|Experts are (still )?reviewing/);
    assert.doesNotMatch(all, /noch nicht wissenschaftlich geprüft|not yet been scientifically tested/);
  }
  const de = JSON.parse(readFileSync("messages/de/emotional.json", "utf8"));
  assert.match(de.beta.text, /Die Fragen sind noch in Entwicklung und nicht wissenschaftlich geprüft/);
  assert.match(readFileSync("messages/de/advisor.json", "utf8"), /Emotionale Kompetenzen sind in der Testphase\. Die Fragen sind noch in Entwicklung und nicht wissenschaftlich geprüft\./);
});
