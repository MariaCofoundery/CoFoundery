import { withWorkstyleCopy } from "@/features/instruments/workstyle/__tests__/localizedSource";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Aus phase116.test.ts uebernommen (28.12.2026), als die fruehere Fassung v3 und ihr Forschungsteil entfernt wurden:
// Der gemeinsame Teambericht bleibt auch fuer Advisors zu, bis alle bereit sind.
const code = (p: string) => withWorkstyleCopy(readFileSync(p, "utf8")).replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("Teamseite: Advisors sehen vor der Bereitschaft einen neutralen Hinweis ohne Details", () => {
  const page = code("src/app/(product)/teams/[teamId]/workstyle/page.tsx");
  assert.match(page, /team === "not_ready" && !membership \? \(/);
  assert.match(page, /t\("advisorNotReady\.title"\)/);
  // Phase 11.7B: Mitglieder sehen die Bereitschaft je Person, Advisors nur den neutralen Hinweis.
  assert.match(page, /current === "not_ready" && membership\s*\?\s*parseTeamReadiness/);
  const advisor = page.slice(page.indexOf('team === "not_ready" && !membership'), page.indexOf('t("advisorNotReady.body")'));
  assert.doesNotMatch(advisor, /TeamReadinessPanel|share|Link/);
});
