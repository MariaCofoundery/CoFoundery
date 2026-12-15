import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { withOrgPins } from "@/features/navigation/workspace/workspaceNav";

/**
 * Schnellzugriff je Organisation (15.12.2026, Befund von Maria): Nach dem Wechsel der Organisation darf nie der Schnellzugriff einer
 * anderen erscheinen. Angeheftet wird je Person UND Organisation; Ausblenden und Reihenfolge bleiben je Person.
 */
const source = (path: string) => readFileSync(path, "utf8");

test("die Leiste bekommt nur den Schnellzugriff der gewaehlten Organisation - ohne Organisation keinen", () => {
  const base = { hidden: ["pages"], order: ["chat"] };
  const a = { pinned: ["funding"], pinnedPages: [{ href: "/advisor/teams/a", label: "Team A" }] };
  assert.deepEqual(withOrgPins(base, a), { hidden: ["pages"], order: ["chat"], pinned: ["funding"], pinnedPages: [{ href: "/advisor/teams/a", label: "Team A" }] });
  assert.deepEqual(withOrgPins(base, undefined), { hidden: ["pages"], order: ["chat"], pinned: [], pinnedPages: [] });
  assert.deepEqual(withOrgPins(null, a)?.pinned, ["funding"]);
  assert.equal(withOrgPins(null, null), null);
});

test("Einbau: Leiste, Stern, Aktionen und Einstellungen arbeiten mit der gewaehlten Organisation", () => {
  const chrome = source("src/features/navigation/workspace/WorkspaceChrome.tsx");
  assert.match(chrome, /withOrgPins\(basePrefs, basePrefs\?\.orgPins\?\.\[pinOrgId\]\)/);
  assert.match(chrome, /withOrgPins\(basePrefs, null\)/);
  assert.equal((chrome.match(/name="orgId" value=\{pinOrgId \?\? ""\}/g) ?? []).length, 3, "jedes Pin-Formular der Leiste traegt die Organisation");
  const star = source("src/features/navigation/workspace/PinStar.tsx");
  assert.match(star, /if \(!state\.enabled \|\| !state\.orgId\) return null;/);
  assert.match(star, /name="orgId" value=\{state\.orgId\}/);
  const actions = source("src/features/navigation/workspace/navPrefsActions.ts");
  assert.match(actions, /client\.rpc\("save_advisor_nav_pins", \{ p_org_id: orgId/);
  assert.match(actions, /p_pinned: \[\], p_pages: \[\]/, "die alten Pin-Spalten bleiben leer");
  assert.match(actions, /if \(!pinOrgId \|\| !\(PIN_KEYS as string\[\]\)\.includes\(key\)\) redirect\(back\);/);
  assert.match(actions, /if \(!pinOrgId \|\| !href\) redirect\(back\);/);
  const layout = source("src/app/layout.tsx");
  assert.match(layout, /loadAllOrgPins\(supabase\)/);
  assert.doesNotMatch(layout, /pinned_pages/);
  for (const path of ["src/app/(product)/advisor/seitenleiste/page.tsx", "src/app/(product)/advisor/los-gehts/page.tsx"]) {
    assert.match(source(path), /loadNavPrefsForOrg\(client, org/, path);
    assert.doesNotMatch(source(path), /pinned_pages/, path);
  }
});

test("Datenbank: eigene Tabelle je Person und Organisation, Schreiben nur in eigener Organisation, Bestand verteilt, Export", () => {
  const sql = source("../supabase/migrations/20270623120000_advisor_nav_pins_per_org.sql");
  assert.match(sql, /primary key \(user_id, org_id\)/);
  assert.match(sql, /using \(user_id = auth\.uid\(\)\)/);
  assert.match(sql, /raise exception 'org_not_allowed'/);
  assert.match(sql, /coalesce\(public\.advisor_nav_page_org\(v_page ->> 'href'\) <> p_org_id, false\)/);
  assert.match(sql, /update public\.advisor_nav_prefs set pinned = '\{\}', pinned_pages = '\[\]'::jsonb/);
  assert.match(source("src/features/account/accountExport.ts"), /table: "advisor_nav_org_pins"/);
  for (const locale of ["de", "en"]) assert.match(JSON.parse(source(`messages/${locale}/navigation.json`)).settings.pinsText, locale === "de" ? /nur in dieser Organisation/ : /only in this organization/);
});
