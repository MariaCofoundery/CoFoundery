import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { CURRENT_INSTRUMENT_ID } from "@/features/instruments/instruments";

// NICHT IMPORTIERT, SONDERN GELESEN. `invitationFlow.ts` zieht die
// Datenbankanbindung mit herein und scheitert ausserhalb von Next an
// `next/headers` - fuer eine Zeichenkette ist das der falsche Preis.

/**
 * Wohin eine Einladung führt.
 *
 * ---------------------------------------------------------------------------
 * DIE EINLADENDE PERSON ENTSCHEIDET
 * ---------------------------------------------------------------------------
 *
 * Bis zum 30.09.2026 führte jede Einladung in die bisherige Fassung — auch
 * zwischen zwei Menschen, die beide gerade erst angekommen waren. Beide
 * füllten einen Fragebogen aus, den es in dieser Form nicht mehr gibt.
 *
 * Umgekehrt gilt es genauso: Wer mit der bisherigen Fassung einlädt, führt die
 * andere Person ebenfalls dorthin — sonst hätten die beiden am Ende zwei Bögen
 * und nichts Gemeinsames.
 */
const lies = (...pfad: string[]) => readFileSync(join(...pfad), "utf8");
const gibtEs = (...pfad: string[]) => existsSync(join(...pfad));
const nextConfig = lies("next.config.mjs");

const flow = lies("src", "features", "onboarding", "invitationFlow.ts");
const migration = lies(
  "..", "supabase", "migrations", "20261084120000_invitation_version.sql");

test("die aktuelle Einladung führt zum bestehenden Team oder v0.4", () => {
  assert.match(flow, /currentTeamForInvitation\(client, user.id, normalizedInvitationId\)/);
  assert.match(flow, /labelKey: "align"/);

  // Und die Kennung kommt mit: Ohne sie landet jemand in einem Fragebogen,
  // den er nicht gesucht hat.
  assert.match(
    flow,
    /return `\$\{CURRENT_WORKSTYLE_HREF\}&invitationId=\$\{encodeURIComponent\(invitationId\)\}`;/,
  );
});

test("die Kennung des Instruments steht nur an einer Stelle", () => {
  // Sie kommt als Parameter in die Datenbankfunktion. Eine zweite Schreibweise
  // im SQL wäre eine zweite Wahrheit, die beim nächsten Umbenennen
  // stillschweigend falsch wird.
  // (Der TS-Aufrufer invitationVersion.ts ist seit 03.11.2026 entfernt; die Migration bleibt.)
  assert.ok(
    !migration.includes(CURRENT_INSTRUMENT_ID),
    "die Migration schreibt die Kennung selbst hin",
  );
  assert.match(migration, /p_instrument text/);
});

test("die Auskunft über eine fremde Person ist eng zugeschnitten", () => {
  // Gefragt wird nach der EINLADENDEN Person, gestellt wird die Frage von der
  // eingeladenen - und die darf fremde `assessments`-Zeilen nicht lesen.
  assert.match(migration, /security definer/);
  assert.match(migration, /set search_path = ''/);
  assert.match(migration, /revoke all on function public\.invitation_uses_previous_version/);

  // Wer die Einladung nicht sehen darf, bekommt `null` und nicht `false` -
  // `false` wäre eine Auskunft.
  assert.match(migration, /if v_inviter is null then\s*return null;/);
});

test("nach dem Einstieg wird nicht anders entschieden als beim Einstieg", () => {
  // Die Abschlussseite schickte bei `needs_questionnaires` immer in den alten
  // Bogen - derselbe Weg mit zwei Zielen.
  // Seit 03.11.2026 entscheidet die Abschlussseite gar nicht mehr selbst: Sie
  // leitet auf den Einstieg (/join/start) weiter, der dann entscheidet.
  // Seit 28.12.2026 gibt es die Seiten unter /invite/[sessionId] nicht mehr; die
  // Weiterleitung steht in next.config.mjs und fuehrt ebenfalls nur zum Einstieg.
  assert.ok(!gibtEs("src", "app", "(product)", "invite", "[sessionId]"));
  assert.ok(nextConfig.includes('{ source: "/invite/:sessionId([0-9a-fA-F-]{36})/:path*", destination: "/join/start?invitationId=:sessionId", permanent: false }'));
});

test("Phase 10: keine Einladung fuehrt mehr in die bisherige Fassung", () => {
  // Frueher bekamen beide Seiten einen Hinweis auf die bisherige Fassung
  // (Maria am 30.09.2026). Seit dem Cutover fuehrt jede Einladung in den
  // aktuellen Weg - der Hinweis waere falsch.
  const einladen = lies("src", "app", "(product)", "invite", "new", "page.tsx");
  assert.doesNotMatch(einladen, /InviteVersionNote|worksWithPrevious/);

  // Der fruehere Bogen legt beim Oeffnen nichts mehr an: Seit 28.12.2026 gibt es
  // die Seiten nicht mehr, gespeicherte Links fuehren aufs eigene Profil.
  for (const seite of ["base", "values"]) {
    assert.ok(!gibtEs("src", "app", "me", seite), seite);
    assert.ok(nextConfig.includes(`{ source: "/me/${seite}/:path*", destination: "/me/profile", permanent: false }`), seite);
  }
  // Der Weiterleitungshelfer fuer den frueheren Bogen hatte keinen Aufrufer mehr und ist entfernt.
  const current = lies("src", "features", "instruments", "workstyle", "current.ts");
  assert.doesNotMatch(current, /currentPathForLegacyQuestionnaire|\/me\/base|\/me\/values/);
});

test("historical profile URLs never create new legacy assessments", () => {
  // Seit 28.12.2026 ist die Seite entfernt; die Adresse leitet auf die aktuelle Arbeitsweise.
  assert.ok(!gibtEs("src", "app", "(product)", "founder-alignment", "profil"));
  assert.ok(nextConfig.includes('{ source: "/founder-alignment/profil/:path*", destination: "/me/profile/workstyle", permanent: false }'));
});
