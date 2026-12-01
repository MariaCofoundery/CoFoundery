import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ecAnswerArgs, ecInputFromStored } from "@/features/instruments/emotional/answers";
import { EC_ITEMS, EC_MANIFEST, EC_STRAIN_FIRST } from "@/features/instruments/emotional/registry";
import { INSTRUMENT_IDS } from "@/features/instruments/instruments";
import { ALIGN_OPTIONAL_PART, ALIGN_PART_KEYS } from "@/features/align/alignModel";
import { buildEcReport, ecEnough } from "@/features/reporting/emotional/model";
import type { EcStoredAnswer } from "@/features/instruments/emotional/answers";

/**
 * Emotionale Kompetenzen v1 (02.12.2026): fünfter Ich-Teil. Eingefrorener Wortlaut, eigene Tabellen, nur für die
 * Person selbst, Block 8 nur mit Einwilligung, Bericht ohne Zahl und ohne Urteil.
 */
const source = (path: string) => readFileSync(path, "utf8");
const code = (path: string) => source(path).replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const migration = source("../supabase/migrations/20270531120000_emotional_competence_v1.sql");

test("Fragen: aus der eingefrorenen Quelle gebaut, Bytes festgehalten, 51 Fragen, 23 Szenarien", () => {
  execFileSync("python3", ["-I", "scripts/build-ec-v1-registry.py", "--check"]);
  assert.equal(createHash("sha256").update(readFileSync("docs/emotional-competence-v1.json")).digest("hex"),
    "20c0918cdb3042abafe3313103e2f3496802f2d311ded1a9269a454d1fee3bf2");
  assert.equal(EC_ITEMS.length, 51);
  assert.equal(EC_ITEMS.filter(item => item.format === "most_least").length, 23);
  assert.deepEqual(EC_MANIFEST.counts.areas, { WAHR: 6, REG: 8, KON: 7, FB: 8, REF: 6, UNS: 4, VER: 4, BEL: 4, QC: 4 });
  assert.ok(INSTRUMENT_IDS.includes("founder-emotional-competence-v1"));
  // Block 8 am Stück, die Sorgfaltsfrage ganz am Ende.
  assert.deepEqual(EC_ITEMS.slice(EC_STRAIN_FIRST, EC_STRAIN_FIRST + 4).map(item => item.area), ["BEL", "BEL", "BEL", "BEL"]);
  assert.equal(EC_ITEMS.at(-1)?.key, "QC-04");
  // Jede Frage und jede Option auf Deutsch und Englisch; keine Vornamen in den Szenarien.
  for (const item of EC_ITEMS) {
    assert.ok(item.prompt.de && item.prompt.en, item.key);
    assert.doesNotMatch(item.prompt.de, /\b(Sara|Jonas|Mia|Can|Tim|Lena)\b/, item.key);
  }
});

test("Antworten: genau eine passende Form; am ehesten und am wenigsten nie dieselbe", () => {
  assert.deepEqual(ecAnswerArgs("WAHR-01", { kind: "most_least", most: "B", least: "C" }),
    { p_item_key: "WAHR-01", p_item_version: "v1.0", p_scale: null, p_most: "B", p_least: "C", p_choice: null, p_did_not_occur: false });
  assert.throws(() => ecAnswerArgs("WAHR-01", { kind: "most_least", most: "B", least: "B" }));
  assert.throws(() => ecAnswerArgs("WAHR-01", { kind: "scale", value: 3 }));
  assert.equal(ecAnswerArgs("REG-01", { kind: "scale", value: 6 }).p_scale, 6);
  assert.throws(() => ecAnswerArgs("REG-01", { kind: "scale", value: 7 }));
  assert.equal(ecAnswerArgs("FB-01", { kind: "did_not_occur" }).p_did_not_occur, true);
  assert.throws(() => ecAnswerArgs("VER-04", { kind: "did_not_occur" }), "VER-04 hat kein „kam nicht vor“");
  assert.throws(() => ecAnswerArgs("FB-01", { kind: "scale", value: 6 }));
  assert.equal(ecAnswerArgs("QC-04", { kind: "choice", option: "partly" }).p_choice, "partly");
  assert.throws(() => ecAnswerArgs("NOPE-01", { kind: "scale", value: 1 }));
  assert.deepEqual(ecInputFromStored({ item_key: "FB-01", item_version: "v1.0", did_not_occur: true }), { kind: "did_not_occur" });
});

function fullAnswers(): EcStoredAnswer[] {
  return EC_ITEMS.filter(item => item.area !== "BEL").map(item =>
    item.format === "most_least" ? { item_key: item.key, item_version: "v1.0", most_option: "B", least_option: "C" }
      : item.format === "care4" ? { item_key: item.key, item_version: "v1.0", choice_option: "very" }
      : { item_key: item.key, item_version: "v1.0", scale_value: 4 });
}

test("Bericht: beschreibt ohne Zahl, Prozent oder Urteil; Kontrollfragen nie; Block 8 nur, wenn eingewilligt", () => {
  const report = buildEcReport(fullAnswers(), null, "de");
  assert.deepEqual(report.areas.map(area => area.area), ["WAHR", "REG", "KON", "FB", "REF", "UNS", "VER"]);
  assert.equal(report.strain, null);
  const text = JSON.stringify(report);
  assert.doesNotMatch(text, /QC-0|Anzeige richtig funktioniert|noch nie über jemanden/);
  assert.doesNotMatch(text, /%|Punkte|Score|kompatibel|Gesamt|\b[0-9]+ von [0-9]+\b/);
  // Häufigste Vorgehensweise zuerst, höchstens drei.
  const wahr = report.areas[0];
  assert.equal(wahr.most[0], "offen nachfragen");
  assert.ok(wahr.most.length <= 3 && wahr.least.length <= 3);
  const withStrain = buildEcReport(fullAnswers(), [{ item_key: "BEL-01", item_version: "v1.0", value: 2 }], "en");
  assert.deepEqual(withStrain.strain?.map(line => line.answer), ["rarely"]);
});

test("Bericht: weniger als die Hälfte beantwortet heißt „noch nicht genug“; „kam nicht vor“ zählt als fehlend", () => {
  assert.equal(ecEnough(1, 4), false);
  assert.equal(ecEnough(2, 4), true);
  assert.equal(ecEnough(3, 7), false);
  const answers = fullAnswers().map(answer => answer.item_key.startsWith("VER-") ? { item_key: answer.item_key, item_version: "v1.0", did_not_occur: true } : answer);
  const ver = buildEcReport(answers, null, "de").areas.find(area => area.area === "VER")!;
  assert.equal(ver.enough, false);
  assert.deepEqual(ver.statements, []);
});

test("Datenbank: eigene Tabellen, Antworten nur über Funktionen, Block 8 getrennt und mit Einwilligung, im Export", () => {
  const sql = migration.replace(/^\s*--.*$/gm, "");
  // Ohne den Kontoexport, der seit jeher auch die Arbeitsweise-Sitzungen liefert.
  const own = sql.slice(0, sql.indexOf("create or replace function public.export_my_restricted_data"));
  assert.doesNotMatch(sql, /grant select on public\.ec_answers|grant select on public\.ec_strain_answers/);
  assert.doesNotMatch(own, /public\.assessments|alignment_answers|alignment_shares|program_view|has_advisor|discovery/);
  assert.match(sql, /create policy ec_runs_select_own on public\.ec_runs for select to authenticated using \(user_id = auth\.uid\(\)\)/);
  assert.match(sql, /'ec_strain'/);
  assert.match(sql, /if fmt = 'recent5' and r\.strain_decision is distinct from 'consented' then raise exception 'ec_strain_consent_required'/);
  assert.match(sql, /delete from public\.ec_strain_answers where run_id = p_run_id;/);
  for (const table of ["ec_runs", "ec_answers", "ec_strain_answers"]) assert.match(sql, new RegExp(`'${table}', coalesce\\(`));
  assert.match(sql, /user_id uuid not null references auth\.users\(id\) on delete cascade/);
});

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

test("Privat: nur die eigenen Seiten lesen den Teil; FIND, Advisor, Programme und Teams nicht", () => {
  const readers = filesUnder("src").filter(path => !path.includes("__tests__") && /get_my_emotional_competence|getMyEmotionalCompetence|ec_answers|ec_strain_answers/.test(code(path)));
  assert.deepEqual(readers.sort(), [
    "src/app/(product)/profile/emotionale-kompetenzen/page.tsx",
    "src/app/me/profile/emotionale-kompetenzen/page.tsx",
    // „Das bist du“: die eigene Karte, nur der eigene Stand.
    "src/app/me/profile/page.tsx",
    "src/features/account/accountExport.ts",
    "src/features/instruments/emotional/data.ts",
  ].sort());
  for (const dir of ["src/features/discovery", "src/features/find", "src/features/advisor", "src/app/(product)/advisor"]) {
    for (const path of filesUnder(dir)) assert.doesNotMatch(source(path), /emotional|ec_runs|EcReport/, path);
  }
});

test("Oberfläche: eigener Haken für Block 8, nichts vorbelegt; kein Fortschritt in Prozent; Texte in beiden Sprachen", () => {
  const flow = code("src/features/instruments/emotional/EcFlow.tsx");
  assert.match(flow, /<input type="checkbox" className="mt-1 h-4 w-4 flex-none" checked=\{checked\}/);
  assert.match(flow, /useState\(false\)/);
  assert.match(flow, /disabled=\{pending \|\| !checked\} onClick=\{\(\) => onDecide\(true\)\}/);
  assert.doesNotMatch(flow, /%|percent|Prozent/);
  const keys = (value: unknown, prefix = ""): string[] => value && typeof value === "object"
    ? Object.entries(value as Record<string, unknown>).flatMap(([key, inner]) => keys(inner, `${prefix}${key}.`)) : [prefix];
  const de = JSON.parse(source("messages/de/emotional.json"));
  const en = JSON.parse(source("messages/en/emotional.json"));
  assert.deepEqual(keys(de).sort(), keys(en).sort());
  assert.doesNotMatch(JSON.stringify(de.report), /%|Score|kompatibel|konfliktanfällig|Konfliktgefahr/);
});

test("Freiwillig: kein Pflichtteil, nicht im Dashboard, nicht im Programm (Marias Entscheidung 02.12.2026)", () => {
  assert.deepEqual([...ALIGN_PART_KEYS], ["work", "can", "strengths", "direction"]);
  assert.equal(ALIGN_OPTIONAL_PART.key, "emotional");
  for (const path of ["src/app/(product)/dashboard/page.tsx", "src/features/dashboard/areasModel.ts", "src/features/dashboard/AreaTiles.tsx", "src/features/dashboard/DashboardAside.tsx", "src/features/advisor/programViews.ts", "src/features/advisor/programChecklistModel.ts", "src/features/advisor/programTodoModel.ts"]) {
    assert.doesNotMatch(code(path), /emotional|ec_runs|EmotionalCompetence/, path);
  }
  // In Align steht der Teil als letzte Zeile mit „Freiwillig“, nie als nächster Schritt.
  const overview = code("src/features/align/AlignOverview.tsx");
  assert.match(overview, /ownRows\.push\(\{\s*key: ALIGN_OPTIONAL_PART\.key/);
  assert.match(overview, /label: t\("status\.optional"\)/);
});
