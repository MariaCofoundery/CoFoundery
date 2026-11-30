import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Teamreview mit Frist (30.11.2026): 30 Tage ab Aktivierung, danach zeigt der Zugang nichts mehr; Verlaengern heisst neu anfragen, mit
 * der Zustimmung aller. Die Pruefung steht an der zentralen Stelle in der Datenbank, nicht an einzelnen Seiten.
 */
const read = (path: string) => readFileSync(path, "utf8");
const MIGRATION = "../supabase/migrations/20270522120000_team_review_expiry.sql";

test("die Frist wird bei der Aktivierung gesetzt und an den zentralen Stellen geprueft", () => {
  const sql = read(MIGRATION);
  assert.match(sql, /add column if not exists expires_at timestamptz/);
  assert.match(sql, /expires_at = pg_catalog\.now\(\) \+ interval '30 days'/);
  const has = sql.slice(sql.indexOf("FUNCTION public.has_advisor_team_review_access"), sql.indexOf("FUNCTION public.get_program_access_for_me"));
  assert.match(has, /review\.expires_at is null or review\.expires_at > pg_catalog\.now\(\)/);
  // Ein abgelaufener Zugang liest sich wie ein beendeter, mit demselben Text (neue Zustimmung aller noetig).
  assert.match(sql, /expires_at <= pg_catalog\.now\(\) then return jsonb_build_object\('state', 'ended'\)/);
  // Keine Verlaengerung durch Einzelne oder durch den Advisor: es gibt keine solche Funktion.
  assert.doesNotMatch(sql, /extend_advisor_team_review|set_advisor_team_review_period/);
});

test("die Mitglieder sehen das Ende, und ein abgelaufener Zugang steht dort nicht mehr als laufend", () => {
  const section = read("src/features/advisor/TeamReviewSection.tsx");
  assert.match(section, /stateActiveUntil/);
  assert.match(section, /new Date\(request\.expiresAt\)\.getTime\(\) > now/);
  for (const locale of ["de", "en"]) {
    assert.ok(JSON.parse(read(`messages/${locale}/account.json`)).teamReview.stateActiveUntil.includes("{date}"), locale);
    assert.match(JSON.stringify(JSON.parse(read(`messages/${locale}/advisor.json`))), locale === "de" ? /nach 30 Tagen abgelaufen/ : /expired after 30 days/);
  }
});
