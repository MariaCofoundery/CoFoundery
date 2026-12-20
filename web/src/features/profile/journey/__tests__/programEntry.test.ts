import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { programEntryFromPath } from "@/features/auth/betaAccess";
import { parseJourneyPayload, rolesFor } from "@/features/profile/journey/journeyModel";

/**
 * Programm-Einstieg (02.12.2026): Wer ueber einen Programmcode oder Teamlink kommt, gibt nur seinen Namen an und geht direkt zum Team.
 * Kein Wahl zwischen Align/Find/Connect, kein "Erinnere mich morgen", dieselbe Abschluss-Aktion wie die Kartenreise.
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("Nur Code- und Teamlink-Pfade gelten als Programm-Einstieg, nicht die Einladung einer Organisation", () => {
  assert.equal(programEntryFromPath("/programm/code/ABCD2345")?.kind, "code");
  assert.equal(programEntryFromPath(`/programm/einladung/${"a".repeat(48)}`)?.kind, "invite");
  assert.equal(programEntryFromPath(`/invite/advisor-org/${"a".repeat(48)}`)?.kind, "advisor-org");
  assert.equal(programEntryFromPath("/dashboard"), null);
  const info = code("src/features/profile/journey/programEntry.ts");
  assert.match(info, /entry\.kind === "advisor-org"\) return null/);
});

test("Die Abschluss-Aktion macht zur Gruenderin, ohne die Wahl der Bereiche, und fuehrt zum Link", () => {
  const view = code("src/features/profile/journey/ProgramEntryWelcome.tsx");
  assert.match(view, /action=\{completeProgramEntryAction\}/);
  assert.match(code("src/features/personalInvite/entryActions.ts"), /return completeJourneyAction\(formData\)/, "derselbe Abschluss wie die Kartenreise");
  assert.doesNotMatch(view, /completeJourneyLaterAction|Erinnere|remind/i);
  assert.match(view, /<input type="hidden" name="next" value=\{next\} \/>/);
  const payload = parseJourneyPayload(JSON.stringify({ areas: ["align"], name: " Lena ", foci: [], expertise: [], where: "", alignPlan: "later", start: "align" }));
  assert.deepEqual(payload?.areas, ["align"]);
  assert.equal(payload?.name, "Lena");
  assert.deepEqual(rolesFor(payload!.areas), ["founder"]);
  const page = code("src/app/welcome/reise/page.tsx");
  assert.match(page, /programEntry \? \(/);
  assert.ok(page.indexOf("onboarding_completed_at) redirect(next)") < page.indexOf("await getProgramEntryInfo"), "wer schon eingefuehrt ist, kommt hier nicht noch einmal her");
});

test("Texte in beiden Sprachen, ohne Auswahl und ohne Versprechen mehr Sichtbarkeit", () => {
  for (const loc of ["de", "en"]) {
    const t = JSON.parse(readFileSync(`messages/${loc}/profile.json`, "utf8")).journey.programEntry;
    for (const key of ["title", "withOrg", "withoutOrg", "text", "name", "nameHint", "button", "pending", "privacy", "error"]) assert.equal(typeof t[key], "string", `${loc} ${key}`);
    assert.match(t.withOrg, /\{org\}/);
    assert.doesNotMatch(JSON.stringify(t), /Find|Connect/);
  }
});
