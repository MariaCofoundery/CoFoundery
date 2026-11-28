import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ALIGN_PART_KEYS, alignPartHref, ALIGN_PART_HREF } from "@/features/align/alignModel";

/**
 * Align aufräumen, Etappe 1 (11/2026): fertige Teile führen zu ihren Ergebnissen; die Paar-Labore haben einen Einstieg.
 */
const source = (path: string) => readFileSync(path, "utf8");

test("Ein fertiger Teil führt zu seinen Ergebnissen, ein offener oder angefangener zum Fragebogen", () => {
  for (const key of ALIGN_PART_KEYS) {
    assert.notEqual(alignPartHref(key, "done"), ALIGN_PART_HREF[key], `${key} fertig führt nicht mehr in den Fragebogen`);
    assert.equal(alignPartHref(key, "open").startsWith(ALIGN_PART_HREF[key]), true, key);
    assert.equal(alignPartHref(key, "started").startsWith(ALIGN_PART_HREF[key]), true, key);
  }
  assert.equal(alignPartHref("work", "done"), "/me/profile/workstyle");
  assert.equal(alignPartHref("strengths", "done"), "/me/profile/strengths");
  // "Stärken entdecken" startet neu, solange der Teil nicht fertig ist.
  assert.match(alignPartHref("strengths", "open"), /\?neu=1$/);
});

test("Commitment Lab und Testprojekt: Einstiegsseite löst das Paar auf, nur eigene Paare, eigener Hinweis ohne Paar", () => {
  const loader = source("src/features/align/pairLab.ts");
  assert.match(loader, /pairs\.length === 1\) redirect/);
  assert.match(loader, /user_a_id\.eq\.\$\{user\.id\},user_b_id\.eq\.\$\{user\.id\}/);
  assert.match(loader, /if \(member\.error \|\| !member\.data\) return null/);
  for (const lab of ["commitment-lab", "test-project"]) {
    const page = source(`src/app/(product)/teams/[teamId]/${lab}/page.tsx`);
    assert.match(page, new RegExp(`<PairLabEntry teamId=\\{teamId\\} lab="${lab}" pairs=\\{data\\.pairs\\}`));
    assert.match(page, /<TeamUnavailable teamId=\{teamId\} \/>/);
  }
  for (const locale of ["de", "en"]) {
    const t = JSON.parse(source(`messages/${locale}/align.json`)).pairEntry;
    for (const key of ["title", "none", "choose", "back", "commitment", "testProject", "lead"]) assert.ok(t[key], `${locale}.${key}`);
  }
});
