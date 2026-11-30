import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Programm verlängern (30.11.2026): nur die Organisation schlägt vor, jede aktuelle Teamperson stimmt einzeln zu, ein Nein beendet den
 * Vorschlag; die Erinnerung steht in der Datenbank und läuft täglich über einen gesicherten Aufruf.
 */
const read = (path: string) => readFileSync(path, "utf8");
const codeOnly = (path: string) =>
  read(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
const MIGRATION = "../supabase/migrations/20270523120000_program_extension.sql";

test("die Regeln stehen in der Datenbank: nur die Organisation schlägt vor, alle aktuellen Mitglieder müssen zustimmen", () => {
  const sql = read(MIGRATION);
  const propose = sql.slice(sql.indexOf("function public.propose_program_extension"), sql.indexOf("function public.withdraw_program_extension"));
  assert.match(propose, /public\.can_manage_team_program\(p_program_id\)/);
  assert.match(propose, /interval '36 months'/);
  const decide = sql.slice(sql.indexOf("function public.decide_program_extension"), sql.indexOf("-- Lesen"));
  assert.match(decide, /public\.is_current_user_founder_team_member\(v_team\)/);
  // Das neue Ende gilt erst, wenn KEINE aktuelle Teamperson ohne Zustimmung übrig ist; ein Nein beendet den Vorschlag.
  assert.match(decide, /if not exists \([\s\S]*?founder_team_members m[\s\S]*?c\.decision = 'approved'/);
  assert.match(decide, /status = 'declined'/);
  // Jede Entscheidung steht im Zustimmungsprotokoll.
  assert.match(decide, /insert into public\.consent_events[\s\S]*'program_code'/);
  // Direkte Tabellenrechte gibt es nicht - nur die Funktionen.
  assert.match(sql, /revoke all on public\.team_program_extensions, public\.team_program_extension_consents from anon, authenticated/);
  // Die Erinnerung ist nur mit dem Service-Schlüssel aufrufbar.
  assert.match(sql, /revoke all on function public\.prepare_program_end_reminders\(\) from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.prepare_program_end_reminders\(\) to service_role/);
});

test("die Oberfläche nennt nie, wer noch fehlt, und lässt Nein zu", () => {
  const ui = codeOnly("src/features/advisor/ProgramExtension.tsx");
  assert.match(ui, /intent="decline"/);
  assert.match(ui, /intent="approve"/);
  // Nur eine Zahl, keine Namen.
  assert.match(ui, /pendingCount/);
  assert.doesNotMatch(ui, /displayName|userId|memberNames/);
  for (const locale of ["de", "en"]) {
    const bundle = JSON.parse(read(`messages/${locale}/advisor.json`)).programExtension;
    for (const key of ["teamTitle", "teamText", "teamRule", "approve", "decline", "propose", "withdraw", "newEnd"]) assert.ok(bundle[key], `${locale}: ${key}`);
  }
  assert.match(JSON.parse(read("messages/de/advisor.json")).programExtension.teamRule, /jede Person im Team zustimmt/);
});

test("die Erinnerung läuft im bestehenden täglichen Lauf mit (kein dritter Zeitplan) und nennt nur eine Zahl", () => {
  const route = codeOnly("src/app/api/cron/connect-suggestions/route.ts");
  assert.match(route, /runProgramEndReminders\(\)\.catch/);
  assert.equal(JSON.parse(read("vercel.json")).crons.length, 2, "Vercel Hobby erlaubt nur zwei Zeitpläne");
  const run = codeOnly("src/features/advisor/programEndReminders.ts");
  assert.match(run, /prepare_program_end_reminders/);
  assert.match(run, /created: Number\(data \?\? 0\)/);
});
