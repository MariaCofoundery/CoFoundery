import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const source = (path: string) => readFileSync(path, "utf8");
/** Ohne Kommentare - sonst findet die Pruefung Begriffe in ihrer Begruendung. */
const codeOnly = (path: string) =>
  source(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

const MIGRATION = "../supabase/migrations/20261007120000_advisor_private_notes.sql";
// GEAENDERT am 28.12.2026: Das Sitzungsblatt der Paar-Begleitung (/advisor/session, Uebergabedokument
// /advisor/session/document, advisorWorkspaceData.ts, advisorWorkspaceActions.ts) ist entfernt. Die Tabellen
// fuer Notizen und Wiedervorlagen bleiben und tragen heute die Handakte zu Personen, Teamdurchsichten und
// Programm-Teams (features/advisor/notebook*). Die Zusagen an die Datenbank bleiben hier; die Zusagen an die
// Handakte selbst prueft personAccess.test.ts.
const NOTEBOOK_FILES = [
  "src/features/advisor/notebookData.ts",
  "src/features/advisor/notebookActions.ts",
  "src/features/advisor/AdvisorNotebook.tsx",
];

const advisorCopy = (locale: string) =>
  (
    JSON.parse(readFileSync(`messages/${locale}/advisor.json`, "utf8")) as {
      dashboard: Record<string, never>;
    }
  );

// ---------------------------------------------------------------------------
// Die Zusage: die Notizen gehören dem Advisor, sonst niemandem
// ---------------------------------------------------------------------------
test("die Datenbank selbst hält die Notizen privat", () => {
  // Das ist der Grund, warum diese Tabelle eine Policy hat und
  // advisor_section_impulses nicht: Die Regel ist so einfach, dass die
  // Datenbank sie halten kann. Damit kann ein Fehler in der Anwendung fremde
  // Notizen nicht herausgeben - die Anfrage bekommt sie nie zu sehen.
  const migration = source(MIGRATION);
  assert.match(migration, /alter table public\.advisor_private_notes enable row level security/);

  for (const operation of ["select", "insert", "update", "delete"]) {
    assert.match(
      migration,
      new RegExp(`advisor_private_notes_owner_${operation}`),
      `keine Policy für ${operation}`
    );
  }
  // In JEDER Richtung dieselbe Bedingung. Eine Policy, die beim Schreiben
  // lockerer ist als beim Lesen, waere eine offene Tuer.
  assert.equal(
    (migration.match(/advisor_user_id = auth\.uid\(\)/g) ?? []).length >= 6,
    true,
    "die Eigentumsbedingung fehlt an einer Stelle"
  );

  // Und nirgends ein Weg daran vorbei.
  assert.doesNotMatch(migration, /security definer/);
  assert.doesNotMatch(migration, /grant .* on table public\.advisor_private_notes/i);
});

test("dieses Feature braucht keinen privilegierten Zugang", () => {
  // Hier liest und schreibt der angemeldete Zugang - und das soll so bleiben,
  // weil es die Datenbank zur durchsetzenden Instanz macht.
  for (const path of NOTEBOOK_FILES) {
    assert.doesNotMatch(
      codeOnly(path),
      /createPrivilegedAccessClient|SERVICE_ROLE|service_role/,
      `${path} greift am RLS vorbei`
    );
  }
});

test("Notizen überleben einen Widerruf, aber nicht das Löschen eines Kontos", () => {
  const migration = source(MIGRATION);
  // An die Beziehung gehaengt: Loescht ein beteiligtes Konto, geht die
  // Beziehung - und mit ihr die Aufzeichnungen ueber diese Menschen.
  assert.match(
    migration,
    /relationship_id uuid not null references public\.relationships \(id\) on delete cascade/
  );
  assert.match(
    migration,
    /advisor_user_id uuid not null references auth\.users \(id\) on delete cascade/
  );

  // Aber der Widerruf ist keine Bedingung fuer den Zugriff - sonst koennte
  // niemand seine eigene Handakte nach Ende des Mandats noch lesen.
  assert.doesNotMatch(migration, /revoked_at/);
  // GEAENDERT am 28.12.2026: Die Schreibregel der Paar-Notizen (wasEverAdvisor ueber relationship_advisors)
  // ist mit dem Sitzungsblatt entfernt. Die Schreibregel der heutigen Handakte (Person, Teamdurchsicht,
  // Programm-Team) prueft personAccess.test.ts ("schreiben darf, wer das Mandat je hatte").
});

// ---------------------------------------------------------------------------
// Die Wiedervorlage
// ---------------------------------------------------------------------------
test("die Wiedervorlage ist seine eigene – die Founder erfahren nichts davon", () => {
  const migration = source(MIGRATION);
  const followUps = migration.slice(migration.indexOf("create table public.advisor_follow_ups"));
  assert.match(followUps, /advisor_follow_ups_owner_select/);
  // Keine Benachrichtigung an irgendwen sonst (seit 28.12.2026 an den Aktionen der heutigen Handakte geprueft).
  for (const path of NOTEBOOK_FILES) {
    assert.doesNotMatch(codeOnly(path), /notification|sendEmail|resend/i, path);
  }
});

// ---------------------------------------------------------------------------
// Das Sitzungsblatt ist entfernt
// ---------------------------------------------------------------------------
// Entfallen mit dem Sitzungsblatt (28.12.2026): "die Oberfläche sagt, dass die Founder die Notizen nicht sehen"
// (am Sitzungsblatt; die Handakte sagt es mit t("private"), siehe personAccess.test.ts), "das Sitzungsblatt zeigt
// keine offenen Setup-Themen", "ohne aktive Freigabe steht dort nichts, sondern der Grund", "eine Wiedervorlage in
// der Vergangenheit wird abgewiesen", "das Sitzungsblatt ist vom Dashboard aus erreichbar", "ohne Freigabe endet der
// Aufruf auf dem Dashboard", "das Übergabedokument enthält die privaten Notizen nicht", "das Dokument zeigt nur, was
// beide Seiten kennen" und "Titel und Beschriftungen werden nicht ein zweites Mal gepflegt".
test("Sitzungsblatt und Uebergabedokument bleiben entfernt, alte Links fuehren in die Begleitung", () => {
  for (const path of [
    "src/app/(product)/advisor/session/page.tsx",
    "src/app/(product)/advisor/session/document/page.tsx",
    "src/features/reporting/advisorWorkspaceData.ts",
    "src/features/reporting/advisorWorkspaceActions.ts",
  ]) {
    assert.ok(!existsSync(path), path);
  }
  assert.ok(source("next.config.mjs").includes('{ source: "/advisor/session/:path*", destination: "/advisor/begleitung", permanent: false }'));
});

// ---------------------------------------------------------------------------
// Die Erinnerung
// ---------------------------------------------------------------------------
test("eine fällige Wiedervorlage steht oben im Dashboard", () => {
  // Eine Verabredung, die man erst findet, wenn man in die richtige Seite
  // hineinschaut, erinnert an nichts. Seit 28.12.2026: zu Personen und
  // Teamdurchsichten (die der Paar-Begleitung werden nicht mehr gezeigt).
  const dashboard = codeOnly("src/app/(product)/advisor/dashboard/page.tsx");
  assert.match(dashboard, /listDueAdvisorFollowUps\(client\)/);
  assert.match(dashboard, /start\.personFollowUp/);
  assert.match(dashboard, /start\.reviewFollowUp/);
  // Ueber den angemeldeten Zugang - die Policy gibt nur eigene Zeilen heraus.
  assert.doesNotMatch(dashboard, /createPrivilegedAccessClient/);
  const data = codeOnly("src/features/advisor/notebookData.ts");
  assert.match(data, /export async function listDueAdvisorFollowUps[\s\S]*\.is\("relationship_id", null\)/);

  for (const locale of ["de", "en"]) {
    const due = advisorCopy(locale).dashboard as unknown as Record<string, { title?: string }>;
    assert.match(
      due.followUpsDue?.title ?? "",
      /plural/,
      `${locale}: der Banner beugt die Anzahl nicht`
    );
  }
});
