import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  ALIGNMENT_V2_INSTRUMENT_ID,
  ALIGNMENT_V21_INSTRUMENT_ID,
  CURRENT_INSTRUMENT_ID,
  INSTRUMENT_IDS,
} from "@/features/instruments/instruments";
import { REGISTRY_V21 } from "@/features/instruments/v21/registryV21";

/**
 * Die Liste der Fassungen steht an drei Orten. Sie darf nicht auseinanderlaufen.
 *
 * Im Code (`INSTRUMENT_IDS`), in den Migrationen (Zeilen in `instruments`) und
 * in den Registraturen (`instrumentId`). Das ist eine bewusste Doppelung - der
 * Code braucht die Liste zur Übersetzungszeit, die Datenbank für den
 * Fremdschlüssel. Doppelungen laufen auseinander, also liest dieser Test die
 * Migrationen, statt ihren Inhalt ein zweites Mal zu behaupten.
 *
 * Was sonst passiert: Die Anwendung schreibt eine Kennung, die es als Zeile
 * nicht gibt, und der Fremdschlüssel schlägt zu - beim ersten Menschen, der
 * den Fragebogen abschickt.
 */

const MIGRATIONS = "../supabase/migrations";

function instrumentIdsInMigrations(): string[] {
  const found = new Set<string>();
  for (const file of readdirSync(MIGRATIONS).filter((name) => name.endsWith(".sql"))) {
    const sql = readFileSync(join(MIGRATIONS, file), "utf8");
    let at = sql.indexOf("into public.instruments");
    while (at !== -1) {
      const end = sql.indexOf(";", at);
      for (const match of sql.slice(at, end).matchAll(/\('([a-z0-9][a-z0-9-]{2,62})',/g)) {
        found.add(match[1]);
      }
      at = sql.indexOf("into public.instruments", at + 1);
    }
  }
  return [...found].sort();
}

test("Code und Migrationen kennen dieselben Fassungen", () => {
  const inMigrations = instrumentIdsInMigrations();
  // GEGENPROBE: Ein Leser, der nichts findet, verträgt sich mit allem.
  assert.ok(inMigrations.length >= 2, `zu wenige gefunden: ${inMigrations.join(", ")}`);
  assert.deepEqual([...INSTRUMENT_IDS].sort(), inMigrations);
});

test("v2 wird noch niemandem vorgelegt", () => {
  // Solange das zwei verschiedene Konstanten sind, kann nichts versehentlich
  // die Neufassung ausliefern - wer v2 meint, muss es hinschreiben.
  assert.notEqual(CURRENT_INSTRUMENT_ID, ALIGNMENT_V2_INSTRUMENT_ID);
  assert.equal(CURRENT_INSTRUMENT_ID, "founder-compatibility-v1");
});

test("die Registratur v2.1 nennt die Fassung, die der Code kennt", () => {
  assert.equal(REGISTRY_V21.instrumentId, ALIGNMENT_V21_INSTRUMENT_ID);
  assert.notEqual(REGISTRY_V21.instrumentId, ALIGNMENT_V2_INSTRUMENT_ID);
});

test("auch v2.1 wird noch niemandem vorgelegt", () => {
  assert.notEqual(CURRENT_INSTRUMENT_ID, ALIGNMENT_V21_INSTRUMENT_ID);
  assert.equal(REGISTRY_V21.status, "draft");
});

test("die Migration archiviert v2 und laesst genau eine Fassung aktiv", () => {
  // Gelesen statt behauptet: Der Test liest die Migrationen, damit er nicht
  // ein zweites Mal aufschreibt, was dort steht.
  const sql = readdirSync(MIGRATIONS)
    .filter((name) => name.endsWith(".sql"))
    .map((name) => readFileSync(join(MIGRATIONS, name), "utf8"))
    .join("\n");
  assert.match(sql, /set status = 'archived'\s*\n?\s*where id = 'founder-alignment-v2'/,
    "keine Migration archiviert v2");
  assert.ok(!/delete from public\.instruments/.test(sql),
    "eine Fassung, die es gab, wird nicht geloescht - Antworten wuerden heimatlos");
});
