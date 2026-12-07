import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import { VENTURE_ALIGNMENT } from "@/features/instruments/align/registries";
import { takeoverRowsFrom, takeoverRowsFromBeta1 } from "@/features/modules/ventureBeta/dataPure";
import { answerText } from "@/features/modules/ventureBeta/answerText";
import { answerContextFor } from "@/features/modules/ventureBeta/answerContext";
import { BETA1_TAKEOVER_IDS, itemsAreIdentical, TAKEOVER_ELIGIBLE, TAKEOVER_PAIRS, takeoverSourceOf, translateV1Value } from "@/features/modules/ventureBeta/takeover";
import { findBetaItem } from "@/features/modules/ventureBeta/registry";

const read = (path: string) => readFileSync(path, "utf8");
const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const UI = join("src", "features", "modules", "ui");
const BETA = join("src", "features", "modules", "ventureBeta");
const PAGE = join("src", "app", "(product)", "founder-alignment", "vorhaben", "beta", "page.tsx");

test("v1-Uebernahme: genau die wirklich identischen Items (seit Beta 2 ohne die Stunden, die jetzt Stufen sind)", () => {
  assert.deepEqual(TAKEOVER_ELIGIBLE.map(([beta, v1]) => `${beta}<-${v1}`), ["E01<-U01", "E02<-G01", "C04<-R09", "F02<-S03"]);
  // Jedes Kandidatenpaar, dessen Frage es in der aktuellen Fassung noch gibt, besteht die Identitaetspruefung.
  assert.equal(TAKEOVER_ELIGIBLE.length, TAKEOVER_PAIRS.filter(([beta]) => findBetaItem(beta)).length);
  // Nicht uebernahmefaehig: veraenderte oder neue Items - auch wenn sie aus v1 stammen.
  for (const id of ["C01", "C02", "C03", "C07", "C09", "C10", "E03", "O01", "F01", "M01", "M02", "M03", "Z01", "Z02", "Z03", "T01", "T02", "N01"]) {
    assert.equal(takeoverSourceOf(id), null, id);
  }
  // C10 (frueher R06/ZC03): andere Optionen -> nicht identisch. E03 (G05): „Keine davon".
  const v1 = (id: string) => VENTURE_ALIGNMENT.items.find((i) => i.itemId === id)!;
  assert.equal(itemsAreIdentical(findBetaItem("C10")!, v1("R06")), false);
  assert.equal(itemsAreIdentical(findBetaItem("E03")!, v1("G05")), false);
  assert.equal(itemsAreIdentical(findBetaItem("O01")!, v1("S06")), false, "Limit 2");
  assert.equal(itemsAreIdentical(findBetaItem("E01")!, v1("U01")), true);
  assert.equal(itemsAreIdentical(findBetaItem("E01")!, v1("G01")), false);
});

test("v1-Uebernahme: nur die Option-Kennungen werden uebersetzt, Auslassungen werden nicht mitgenommen", () => {
  assert.deepEqual(translateV1Value("E01", { optionId: "U01_o3" }), { optionId: "E01_o3" });
  assert.deepEqual(translateV1Value("C01", { number: 12, unit: "Stunden pro Woche", condition: "schwankt" }), { number: 12, unit: "Stunden pro Woche", condition: "schwankt" });
  assert.deepEqual(translateV1Value("C04", { optionId: "R09_o1", date: "2027-01-01" }), { optionId: "C04_o1", date: "2027-01-01" });
  assert.deepEqual(translateV1Value("C03", { optionIds: ["R06_o1"] }), { optionIds: ["R06_o1"] }, "kein Kandidat: nichts wird uebersetzt");
  const rows = takeoverRowsFrom([
    { block_id: "U01", answer_format: "ordinal_choice", value: { optionId: "U01_o2" }, missing_code: null },
    { block_id: "G01", answer_format: "single_choice", value: null, missing_code: "cannot_assess" },
    { block_id: "R06", answer_format: "multi_choice", value: { optionIds: ["R06_o1"] }, missing_code: null },
  ]);
  assert.deepEqual(rows, [{ block_id: "E01", answer_format: "ordinal_choice", value: { optionId: "E01_o2" }, missing_code: null }]);
});

test("Beta-1-Uebernahme (07.12.2026): alle woertlich gleichen Fragen, auch bewusste Auslassungen; geaenderte Fragen nie", () => {
  assert.deepEqual([...BETA1_TAKEOVER_IDS], ["Z01", "Z02", "Z03", "F01", "F02", "O01", "C04", "M01", "M01p", "M02", "M02p", "M03", "T01", "T02", "E01", "E02", "E03", "N01"]);
  for (const id of ["A01", "A02", "C05", "C06", "C07", "C08", "C09", "C10", "C11"]) assert.ok(!BETA1_TAKEOVER_IDS.includes(id), id);
  const rows = takeoverRowsFromBeta1([
    { block_id: "Z01", answer_format: "single_choice", value: { optionId: "Z01_o2" }, missing_code: null },
    { block_id: "M03", answer_format: "number_range", value: null, missing_code: "not_decided" },
    { block_id: "C01", answer_format: "number_range", value: { number: 20, unit: "Stunden pro Woche" }, missing_code: null },
    { block_id: "C03", answer_format: "multi_choice", value: { optionIds: ["C03_o1"] }, missing_code: null },
  ]);
  assert.deepEqual(rows.map((row) => row.block_id), ["Z01", "M03"], "Stunden und Haupttaetigkeit werden nicht umgerechnet");
  assert.equal(rows[1]!.missing_code, "not_decided");
  // Die Seite: Beta 1 geht vor v1, nie gemischt; der Bogen beginnt nach der Uebernahme beim ersten offenen Block.
  const data = code(join(BETA, "data.ts"));
  assert.match(data, /takeover: fromBeta1\.length > 0 \? fromBeta1 : fromV1/);
  const page = code(PAGE);
  assert.match(page, /startAtOpen=\{from === "takeover"\}/);
  assert.match(page, /takeover\.beta1Title/);
  const de = JSON.parse(read("messages/de/ventureBeta.json"));
  assert.match(de.takeover.beta1Text, /nur noch die neuen Fragen offen/);
  assert.match(de.takeover.beta1Text, /Abgeben und teilen musst du selbst/);
});

test("v1-Uebernahme nur auf ausdrueckliche Aktion - nie automatisch, nie in einen bestehenden Entwurf", () => {
  const actions = code(join(BETA, "actions.ts"));
  // Kopiert wird nur in `startBeta`, und nur wenn der Entwurf dabei NEU entstand.
  assert.match(actions, /draft\.created && \(source === "takeover" \|\| source === "previous" \|\| fromVenture\)/);
  // Seit 30.11.2026 auch aus einem anderen Vorhaben der Person (`from:<Vorhaben>`) - ebenfalls nur in einen neuen Entwurf, nur auf Knopfdruck.
  assert.match(actions, /source\.startsWith\("from:"\)/);
  assert.equal([...actions.matchAll(/loadBetaPageState/g)].length, 2, "Import und der eine Aufruf in startBeta");
  assert.equal([...actions.matchAll(/loadOtherVentureAnswers/g)].length, 2, "Import und der eine Aufruf in startBeta");
  // Das Lesen der Seite (data.ts) schreibt nichts.
  assert.doesNotMatch(code(join(BETA, "data.ts")), /\.(insert|update|upsert|delete)\(/);
  // Auf der Seite gibt es die Uebernahme nur als Formular mit ausdruecklichem Knopf.
  const page = code(PAGE);
  assert.match(page, /name="source" value="takeover"/);
  assert.match(page, /name="source" value="empty"/);
  assert.match(page, /value=\{`from:\$\{other\.ventureId\}`\}/);
  assert.doesNotMatch(page, /\.(insert|update)\(/);
  // Der Ausgangspunkt wird vor dem Abgeben gekennzeichnet; abgegeben wird erst per Knopf.
  assert.match(code(join(UI, "BetaFlow.tsx")), /same\.\$\{earlierSource\}|t\(`same\./);
  const de = JSON.parse(read("messages/de/ventureBeta.json"));
  assert.match(de.takeover.title, /können als Ausgangspunkt übernommen werden/);
  assert.match(de.takeover.text, /Abgeben musst du selbst/);
});

test("Flow: Autosave je Frage, Abgabe nur mit allen 22 und den geltenden Anschlussfragen, kein Fortschritt in Zahlen", () => {
  const flow = code(join(UI, "BetaFlow.tsx"));
  assert.match(flow, /saveBetaAnswer/);
  assert.match(flow, /clearBetaAnswer/);
  assert.match(flow, /submitBeta/);
  assert.match(flow, /\[\.\.\.coreIds, \.\.\.followUpIds\.filter\(applies\)\]\.every/);
  // Anschlussfragen erscheinen nur, wenn sie zur Ausgangslage passen - dieselbe Regel wie bei der Abgabe.
  assert.match(flow, /followUpApplies/);
  assert.match(flow, /!item \|\| !applies\(itemId\)/);
  assert.match(flow, /SAVE_DELAY_MS/);
  assert.doesNotMatch(flow, /progress|prozent|percent|%|\bof\s+\d|von\s+\d|\.length\s*\/|\/\s*coreIds/i);
  // Die privaten Betragsfelder: eigene Kennzeichnung, nur unter ihrer Hauptfrage.
  assert.match(flow, /data-private-item/);
  assert.match(flow, /flow\.privateBadge/);
  assert.match(flow, /basisOptionIds/);
  // Die Seite weist ausdruecklich aus: Abgeben teilt nichts.
  assert.match(flow, /flow\.submitDoesNotShare/);
  const de = JSON.parse(read("messages/de/ventureBeta.json"));
  assert.match(de.flow.submitDoesNotShare, /teilt nichts/);
  assert.match(de.flow.privateBadge, /Nur für dich/);
  // Abgabe: serverseitig alle 19 verlangt; ein veralteter privater Betrag faellt vor der Abgabe weg.
  const actions = code(join(BETA, "actions.ts"));
  assert.match(actions, /const required = \[\.\.\.BETA_CORE_ITEM_IDS, \.\.\.BETA_FOLLOW_UP_IDS\.filter\(applies\)\]/);
  assert.match(actions, /followUpApplies\(item, answerFor\)/);
  assert.match(actions, /reason: "incomplete"/);
  assert.match(actions, /stale/);
  // Eine Abgabe teilt nichts: keine Freigabe im Lebenszyklus.
  assert.doesNotMatch(actions, /set_assessment_team_share|assessment_team_shares|setBetaShare/);
});

test("Ergebnis: acht Bloecke, deterministische Saetze, die privaten Betraege nur in der eigenen Sicht", () => {
  const summary = code(join(UI, "BetaSummary.tsx"));
  assert.match(summary, /BETA_BLOCKS\.map/);
  assert.match(summary, /summary\.\$\{itemId\}/);
  assert.match(summary, /result\.privateAmount/);
  // Kein Modell, keine Interpretation.
  assert.doesNotMatch(summary, /openai|anthropic|llm|\bAI\b|\bKI\b|ollama/i);
  // answerText: Beschriftungen aus der Registry, Datum und Betrag nach Sprache, Freitext unveraendert.
  const ctx = answerContextFor("de");
  const z03 = findBetaItem("Z03")!;
  assert.equal(answerText(z03, { kind: "option", optionId: "Z03_o6", text: "ein Meilenstein" }, ctx), "Etwas anderes: ein Meilenstein");
  assert.equal(answerText(findBetaItem("M03")!, { kind: "number", number: 6, unit: "Monate" }, ctx), "6 Monate");
  assert.equal(answerText(findBetaItem("C07")!, { kind: "option", optionId: "C07_o5" }, ctx), "31–40");
  const en = answerContextFor("en");
  assert.equal(answerText(findBetaItem("C01")!, { kind: "number", number: 12, unit: "Stunden pro Woche" }, en), "12 hours per week");
  assert.equal(answerText(findBetaItem("M01")!, { kind: "option", optionId: "M01_o2", date: "2027-03-01" }, ctx).startsWith("Ab einem Datum ("), true);
  assert.equal(answerText(findBetaItem("T01")!, { kind: "missing", code: "not_decided" }, en), "I have not decided yet");
});

test("Freigabe: ausdruecklich, ohne Vorauswahl, nie durch die Abgabe; Widerruf mit Bestaetigung", () => {
  const panel = code(join(UI, "BetaSharePanel.tsx"));
  assert.match(panel, /name="shared" value="true"/);
  assert.match(panel, /name="shared" value="false"/);
  assert.doesNotMatch(panel, /type="checkbox"|defaultChecked|checked=/);
  assert.match(panel, /<details/);
  assert.match(panel, /share\.revokeConfirm/);
  const share = code(join(BETA, "shareActions.ts"));
  assert.deepEqual([...share.matchAll(/\.rpc\(\s*"([a-z_]+)"/g)].map((m) => m[1]), ["set_assessment_team_share"]);
  assert.doesNotMatch(share, /\.from\(|team_shares|alignment_shares|advisor/);
  assert.match(share, /choice !== "true" && choice !== "false"/);
  // Das Panel gibt es nur nach einer Abgabe, mit der ID dieses Durchlaufs; ein aelterer aktiver Share bleibt widerrufbar.
  const page = code(PAGE);
  assert.match(page, /state\.submitted \? \(\s*<BetaSharePanel/);
  assert.match(page, /assessmentId=\{state\.submitted\.id\}/);
  assert.match(page, /olderSharedId=/);
  const de = JSON.parse(read("messages/de/ventureBeta.json"));
  assert.match(de.share.explain.p1, /alle aktuellen Teammitglieder/);
  assert.match(de.share.revokeConfirm, /vorübergehend/);
});

test("Teamreport: fuenf Gruppen, Gespraechsanlaesse zuerst, needs_clarification als „abstimmen\" - nicht als Warnung", () => {
  const report = code(join(UI, "BetaTeamReport.tsx"));
  for (const bucket of ["clarify", "impulse", "differences", "common"]) assert.match(report, new RegExp(`data-bucket="${bucket}"`));
  // Reihenfolge: abstimmen, Impulse, Unterschiede, Gemeinsames.
  const order = ["clarify", "impulse", "differences", "common"].map((b) => report.indexOf(`data-bucket="${b}"`));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  // Orange (amber) heisst „abstimmen / Gespraech lohnt" - nie Rot, nie Warnung, nie Risiko.
  assert.doesNotMatch(report, /warn|risiko|risk|alert|rot\b|red-/i);
  const de = JSON.parse(read("messages/de/ventureBeta.json")).report;
  assert.equal(de.clarify.title, "Das solltet ihr konkret abstimmen");
  // Die Gespraechsanlaesse sind keine Warnungen: weder Titel noch Leitsaetze sprechen von Risiko oder Warnung.
  assert.doesNotMatch(JSON.stringify([de.clarify, de.impulse, de.differences, de.common]), /warn|risiko|risk|gefahr|problem/i);
  assert.equal(Object.keys(de.groups).length, 5);
  assert.equal(de.groups.direction.title, "Wohin wollt ihr?");
  // Die Seite holt den Report nur bei Bereitschaft und kennt vorher keine Namen.
  const teamPage = code(join("src", "app", "(product)", "teams", "[teamId]", "vorhaben-beta", "page.tsx"));
  assert.match(teamPage, /readiness\.status === "ready" \? await loadBetaComparison/);
  assert.match(teamPage, /comparison\?\.status === "ready" \? compareBeta/);
  assert.match(teamPage, /if \(!readiness\) return <TeamUnavailable/);
  assert.doesNotMatch(teamPage, /\.from\(|alignment_answers|assessments/);
  assert.doesNotMatch(teamPage.slice(teamPage.indexOf(") : (")), /people|comparison\./);
});

test("private Felder (GR01P/GR02P) erreichen nie den Team-Pfad, den Report oder den Vergleich", () => {
  for (const file of [join(BETA, "compare.ts"), join(BETA, "teamData.ts"), join(BETA, "compareConfig.ts"), join(UI, "BetaTeamReport.tsx"), join("src", "features", "teams", "TeamGlance.tsx")]) {
    assert.doesNotMatch(code(file), /M01p|M02p|BETA_PRIVATE_BLOCK_IDS|isBetaPrivateBlock/, file);
  }
  // Der Team-Report kennt nur die 19 Core-Items: die Engine iteriert ueber `betaCoreItems()`.
  assert.match(code(join(BETA, "compare.ts")), /betaCoreItems\(\)/);
  // Serverseitig: Allowlist (pgTAP prueft die Funktion gegen die echte Datenbank).
  const sql = read(join("..", "supabase", "migrations", "20261207120000_assessment_share_instruments.sql"));
  assert.match(sql, /r\.block_id = any \(visible\)/);
  assert.doesNotMatch(sql.replace(/--.*$/gm, ""), /select \*[^;]*alignment_answers[^;]*jsonb_agg|to_jsonb\(r\)/);
});

test("Profil und Team: keine eigene Probelauf-Karte im Profil (einzige Fassung seit 12.11.); v1 unveraendert; Advisor ohne Zugriff", () => {
  const profile = code(join("src", "app", "me", "profile", "page.tsx"));
  // Durchsicht 30.11.2026: Die Karte "Venture Alignment (Beta)" war ein zweiter Einstieg zum selben Ziel und ist entfallen.
  assert.doesNotMatch(profile, /BetaProfileCard/);
  assert.ok(profile.indexOf('anchorModuleId="venture_core"') > 0, "Vertiefungen bleiben");
  assert.doesNotMatch(profile, /isVentureBetaEnabled/);
  // Die Team-Seite: seit 30.11.2026 der Einstieg ueber die Vorhaben-Karte in "Wir auf einen Blick" (keine eigene Extra-Karte mehr).
  assert.match(code(join("src", "features", "teams", "TeamGlance.tsx")), /\/founder-alignment\/vorhaben\/beta\?venture=/);
  // Advisor: nirgends in der Beta.
  for (const file of [join(BETA, "actions.ts"), join(BETA, "shareActions.ts"), join(BETA, "teamData.ts"), join(UI, "BetaTeamReport.tsx"), PAGE]) {
    assert.doesNotMatch(code(file), /advisor|discovery|connect|network/i, file);
  }
  // v1 bleibt unveraendert: kein Beta-Code in den v1-Dateien.
  for (const file of [join("src", "features", "instruments", "align", "answerActions.ts"), join("src", "features", "instruments", "align", "reportData.ts")]) {
    assert.doesNotMatch(read(file), /ventureBeta|venture-alignment-v2/i, file);
  }
});

test("Kurzfassung und Grafiken: nur Signale und Positionen - kein Wert, kein Ranking", async () => {
  const { summarizeReport, classOf } = await import("@/features/modules/ventureBeta/reportSummary");
  const cell = { personId: "a", name: "A", isViewer: true, answer: { kind: "none" as const } };
  const result = (itemId: string, signal: Parameters<typeof classOf>[0]) => ({ itemId, signal, cells: [cell], pairGaps: [] });
  const summary = summarizeReport([result("Z01", "needs_clarification"), result("Z02", "conversation_only"), result("Z03", "same"), result("F01", "neutral_difference"), result("F02", "none")]);
  assert.deepEqual(summary.clarify, ["Z01"]);
  assert.deepEqual(summary.talk, ["Z02"]);
  assert.deepEqual(summary.agreed, ["Z03"]);
  assert.deepEqual(summary.different, ["F01", "F02"]);
  assert.equal(summary.tiles.length, 5);
  // Nur Listen von Themen - keine Zahl, die ein Urteil waere.
  assert.deepEqual(Object.keys(summary).sort(), ["agreed", "clarify", "different", "talk", "tiles"]);

  const charts = code(join(UI, "BetaCharts.tsx"));
  // Farbe UND Buchstabe, nie nur Farbe; keine Punktzahl, kein Radar, keine Ampel.
  assert.match(charts, /aria-label=\{name\}/);
  assert.doesNotMatch(charts, /radar|score|ampel|traffic|rank|percent/i);
  for (const chart of ["option-rows", "choice-matrix", "hours", "number-bars"]) assert.match(charts, new RegExp(`data-chart="${chart}"`));
  // Der Report waehlt die Grafik nach der Form der Frage.
  const report = code(join(UI, "BetaTeamReport.tsx"));
  assert.match(report, /<HoursChart/);
  assert.match(report, /answerFormat === "multi_choice"[\s\S]{0,200}<ChoiceMatrix/);
  assert.match(report, /<OptionRows/);
  assert.match(report, /report\.next\.title|report\.next\./);
  // Das Wichtigste, Wo ihr steht, fuenf Gruppen, Als Naechstes - in dieser Reihenfolge.
  const order = ["data-report-summary", "data-report-map", "BETA_REPORT_GROUPS.map", "data-report-next"].map((m) => report.indexOf(m));
  assert.ok(order.every((i) => i > 0) && [...order].sort((a, b) => a - b).join() === order.join(), order.join());
});

test("Als Nächstes: echte Ziele - das einzige Paar fuer das Commitment Lab, sonst die Teamseite; der Report bekommt sie von aussen", () => {
  const page = code(join("src", "app", "(product)", "teams", "[teamId]", "vorhaben-beta", "page.tsx"));
  assert.match(page, /ownPairs\.length === 1/);
  assert.match(page, /commitment-lab\/\$\{encodeURIComponent\(ownPairs\[0\]!\.relationshipId\)\}/);
  assert.match(page, /collaboration-lab\/read-my-mind/);
  // Nur gelesen: kein Schreiben auf der Seite.
  assert.doesNotMatch(page, /\.(insert|update|upsert|delete)\(|\.rpc\(/);
  const report = code(join(UI, "BetaTeamReport.tsx"));
  assert.match(report, /links: BetaReportLinks \| null/);
  // Im echten Bericht fuehren die Wege ins Team; nur das Beispiel (ohne Team dahinter) laesst sie weg.
  assert.match(report, /href: example \? null : links\?\.setup/);
  // Handy: Rasterkinder duerfen schrumpfen, sonst sprengt die Matrix die Seite.
  assert.match(report, /min-w-0 rounded-2xl/);
});
