import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  ACCOUNT_EXPORT_LINKED_RPC,
  ACCOUNT_EXPORT_PAIR_TABLES,
  ACCOUNT_EXPORT_RESTRICTED_TABLES,
  ACCOUNT_EXPORT_TABLES,
  withoutSecrets,
} from "@/features/account/accountExport";

/**
 * Datenexport lueckenlos (20270707120000). Der Waechter in der Datenbank (account_export_coverage.sql) ordnet jede
 * Kontospalte ein; dieser Test haelt seine Liste "client" und die Datei accountExport.ts zusammen. So kann weder eine
 * Tabelle aus dem Code verschwinden, waehrend der Waechter sie noch als exportiert fuehrt, noch umgekehrt.
 */
const root = path.resolve(process.cwd(), "..");
const read = (relative: string) => readFileSync(path.join(root, relative), "utf8");
const coverageSql = read("supabase/tests/account_export_coverage.sql");
const migration = read("supabase/migrations/20270707120000_account_export_coverage.sql");
const exportCode = read("web/src/features/account/accountExport.ts");

function classified(how: string): Set<string> {
  const pattern = new RegExp(`\\('([a-z0-9_]+)', '([a-z0-9_]+)', '${how}'\\)`, "g");
  return new Set([...coverageSql.matchAll(pattern)].map((match) => `${match[1]}.${match[2]}`));
}

test("die Liste 'client' im Waechter ist genau das, was accountExport.ts mit dem Konto der Person liest", () => {
  const inCode = new Set<string>([
    ...ACCOUNT_EXPORT_TABLES.map((entry) => `${entry.table}.${entry.column}`),
    ...ACCOUNT_EXPORT_PAIR_TABLES.flatMap((entry) => entry.columns.map((column) => `${entry.table}.${column}`)),
  ]);
  const inGuard = classified("client");
  assert.deepEqual([...inGuard].filter((pair) => !inCode.has(pair)).sort(), [], "im Waechter, aber nicht im Code");
  assert.deepEqual([...inCode].filter((pair) => !inGuard.has(pair)).sort(), [], "im Code, aber nicht im Waechter");
});

test("was der Waechter ueber export_my_restricted_data fuehrt, steht auch in der Liste des Codes", () => {
  const restricted = new Set<string>(ACCOUNT_EXPORT_RESTRICTED_TABLES);
  for (const pair of classified("restricted")) {
    assert.ok(restricted.has(pair.split(".")[0]), pair);
  }
});

test("das Zustimmungsprotokoll ist im Export, die Zustimmungen anderer nicht", () => {
  assert.ok(ACCOUNT_EXPORT_TABLES.some((entry) => entry.table === "consent_events" && entry.column === "user_id"));
  assert.ok(ACCOUNT_EXPORT_TABLES.some((entry) => entry.table === "research_consent_audit_log"));
  assert.match(coverageSql, /\('consent_events', 'actor_user_id', 'nicht andere:/);
});

test("der Rest kommt ueber eine schmale Funktion mit fester Liste, ohne Eingabe der Person im SQL", () => {
  assert.equal(ACCOUNT_EXPORT_LINKED_RPC, "export_my_linked_rows");
  assert.match(exportCode, /client\.rpc\(ACCOUNT_EXPORT_LINKED_RPC\)/);
  // Lesefehler einzelner Tabellen landen unter nichtEnthalten, nicht im Nichts.
  assert.match(exportCode, /for \(const failed of linkedData\.errors \?\? \[\]\)/);
  assert.match(migration, /security definer/);
  assert.match(migration, /set search_path = ''/);
  assert.match(migration, /where \$1 in \(%s\)', *\n? *spec\.table_name/);
  assert.match(migration, /revoke all on function public\.export_my_linked_rows\(\) from public, anon;/);
  assert.match(migration, /revoke all on function public\.account_export_linked_spec\(\) from public, anon, authenticated;/);
  // Die Richtung zaehlt: eigene Meldungen ja, Meldungen gegen einen selbst nie (Meldeschutz).
  assert.match(migration, /\('network_reports', array\['reporter_user_id'\]::text\[\], array\['admin_note', 'moderated_by'\]::text\[\]\)/);
  assert.doesNotMatch(migration, /reported_user_id'\]/);
  assert.match(coverageSql, /\('network_reports', 'reported_user_id', 'nicht meldeschutz:/);
  assert.match(coverageSql, /\('safety_reports', 'reported_user_id', 'nicht meldeschutz:/);
  assert.match(coverageSql, /\('network_blocks', 'blocked_user_id', 'nicht meldeschutz:/);
  // Schluessel fuer Mitteilungen aufs Handy bleiben draussen.
  assert.match(migration, /\('push_subscriptions', array\['user_id'\]::text\[\], array\['endpoint', 'p256dh', 'auth'\]::text\[\]\)/);
});

test("Zugangsschluessel fallen aus jeder Zeile, gleich ueber welchen Weg sie kommt", () => {
  assert.deepEqual(withoutSecrets({ id: "1", token_hash: "x", invite_token_hash: "y", note: "bleibt" }), { id: "1", note: "bleibt" });
  assert.equal(withoutSecrets(null), null);
  assert.match(exportCode, /daten\[table\] = daten\[table\]\.map\(withoutSecrets\)/);
});

test("der Export sagt in Worten, was bewusst fehlt", () => {
  assert.match(exportCode, /bewusstNichtDabei: \[\.\.\.BEWUSST_NICHT_DABEI\]/);
  for (const phrase of ["Meldungen und Blockierungen", "Arbeitsnotizen von Advisors", "Technische Schluessel", "Kontaktlisten einer Organisation", "Zwischenspeicher"]) {
    assert.ok(exportCode.includes(phrase), phrase);
  }
});
