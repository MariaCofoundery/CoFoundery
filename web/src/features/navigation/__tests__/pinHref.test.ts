import test from "node:test";
import assert from "node:assert/strict";
import { cleanPinLabel, normalizePinHref, withoutOrg } from "@/features/navigation/workspace/pinHref";

/**
 * Welche Adresse beim Anheften gemerkt wird (03.12.2026): nur Seiten des Arbeitsbereichs, nur stabile Teile.
 */
test("nur Seiten des Arbeitsbereichs, nie fremde oder absolute Adressen", () => {
  for (const bad of ["https://example.com/advisor/teams", "//example.com", "/\\evil", "/admin", "/dashboard", "/advisor/../admin", "javascript:alert(1)", "", "advisor/teams", "/advisorx"]) {
    assert.equal(normalizePinHref(bad), null, bad);
  }
  assert.equal(normalizePinHref("/advisor/teams"), "/advisor/teams");
  assert.equal(normalizePinHref("/advisor/teams/"), "/advisor/teams");
  assert.equal(normalizePinHref("/events"), "/events");
  assert.equal(normalizePinHref("/advisor/teams/e1c0b0a0-0000-4000-8000-000000000001/personen"), "/advisor/teams/e1c0b0a0-0000-4000-8000-000000000001/personen");
});

test("nur Seite, Reiter, Ansicht, Filter, Organisation - Meldungen und Reste fallen weg", () => {
  assert.equal(normalizePinHref("/advisor/organisation?saved=1&tab=funding&flowError=assign&utm=x"), "/advisor/organisation?tab=funding");
  assert.equal(normalizePinHref("/advisor/teams?ansicht=personen&erinnert=ja"), "/advisor/teams?ansicht=personen");
  assert.equal(normalizePinHref("/advisor/organisation?tab=flow&org=5498b60c-508a-4da4-b31b-9422d64b2786"), "/advisor/organisation?org=5498b60c-508a-4da4-b31b-9422d64b2786&tab=flow");
  // Werte mit Sonderzeichen werden nicht uebernommen.
  assert.equal(normalizePinHref("/advisor/teams?filter=a b<script>"), "/advisor/teams");
  assert.equal(normalizePinHref(`/advisor/teams/${"x".repeat(400)}`), null);
});

test("withoutOrg: fuer den Vergleich mit den Eintraegen der Leiste", () => {
  assert.equal(withoutOrg("/advisor/organisation?org=abc&tab=funding"), "/advisor/organisation?tab=funding");
  assert.equal(withoutOrg("/advisor/organisation?tab=funding&org=abc"), "/advisor/organisation?tab=funding");
  assert.equal(withoutOrg("/advisor/teams?org=abc"), "/advisor/teams");
  assert.equal(withoutOrg("/advisor/teams"), "/advisor/teams");
});

test("cleanPinLabel: eine Zeile, hoechstens 60 Zeichen", () => {
  assert.equal(cleanPinLabel("  Nachtschicht \n  › Personen "), "Nachtschicht › Personen");
  assert.equal(cleanPinLabel("x".repeat(100)).length, 60);
  assert.equal(cleanPinLabel(null), "");
});
