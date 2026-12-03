import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dueState, nextFlowStep, nextFlowSteps, parseFlowSettings, parseProgramFlows } from "@/features/advisor/programFlowModel";

/**
 * Programmablauf (02.12.2026, Konzept https://claude.ai/artifact/MqiGSfGCJWk6V2QEFfb4GH): einmal je Organisation, Pflicht/optional,
 * Reihenfolge als Empfehlung, freiwillige Fristen nur mit Erinnerungen. Zustimmung bleibt die Grenze.
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const sql = readFileSync("../supabase/migrations/20270604120000_program_flow.sql", "utf8").replace(/^\s*--.*$/gm, "");
const fn = (name: string) => sql.slice(sql.indexOf(`function public.${name}(`), sql.indexOf("$$;", sql.indexOf(`function public.${name}(`)));

test("Fristen: Kalendertage in Berlin, bald ab sieben Tagen, danach vorbei", () => {
  assert.equal(dueState(null, "2027-01-10"), "none");
  assert.equal(dueState("2027-01-20", "2027-01-10"), "upcoming");
  assert.equal(dueState("2027-01-17", "2027-01-10"), "soon");
  assert.equal(dueState("2027-01-10", "2027-01-10"), "today");
  assert.equal(dueState("2027-01-09", "2027-01-10"), "past");
});

test("Modell: Reihenfolge aus der Datenbank, Als Naechstes = erster offener Pflichtschritt, erledigte Schritte ohne Fristhinweis", () => {
  const flows = parseProgramFlows([{
    program_id: "p1", team_id: "t1", org_name: "Org", i_approved: true, today: "2027-01-10",
    steps: [
      { view: "work", required: true, due_on: "2027-01-01", done: true },
      { view: "strengths", required: true, due_on: "2027-01-12", done: false },
      { view: "team_compare", required: true, due_on: null, done: false },
      { view: "values", required: false, due_on: null, done: false },
      { view: "unbekannt", required: true, done: false },
    ],
    pending: [{ view: "direction", mine: false }],
  }]);
  assert.equal(flows.length, 1);
  const flow = flows[0];
  assert.deepEqual(flow.steps.map((s) => s.view), ["work", "strengths", "team_compare", "values"], "Unbekanntes faellt weg, Reihenfolge bleibt");
  assert.equal(flow.steps[0].due, "none", "erledigt: keine Frist mehr");
  assert.equal(flow.steps[1].due, "soon");
  assert.equal(flow.steps[2].kind, "team");
  assert.equal(flow.steps[2].href, "/teams/t1/workstyle");
  assert.equal(nextFlowStep(flow)?.view, "strengths");
  assert.deepEqual(nextFlowSteps(flows, 3).map((x) => x.step.view), ["strengths", "team_compare"], "optionale Schritte nie auf der Startseite");
  assert.deepEqual(nextFlowSteps([{ ...flow, iApproved: false }], 3), [], "vor der eigenen Zustimmung nichts");
  assert.deepEqual(parseFlowSettings([{ view_key: "work", required: false, due_on: null }, { view_key: "nope" }]), [{ view: "work", required: false, dueOn: null }]);
});

test("Datenbank: Herausnehmen wirkt sofort, Hinzunehmen erst nach Zustimmung aller; Fristen nur bei Pflicht", () => {
  const save = fn("save_program_flow");
  assert.match(save, /org_has_right\(p_org_id, 'teams'\)/);
  assert.match(save, /program_flow_team_compare_needs_work/);
  assert.match(save, /program_flow_due_only_required/);
  assert.match(save, /if not p\.views <@ v_views then\s+perform public\.program_set_views/);
  assert.doesNotMatch(save, /program_set_views\(p\.id, p\.views \|\| /, "speichern fuegt laufenden Programmen nie etwas hinzu");
  const apply = fn("program_apply_view_consents");
  assert.match(apply, /not exists \(\s*select 1 from public\.founder_team_members m where m\.team_id = p\.team_id\s*and not exists \(select 1 from public\.team_program_view_consents c/);
  assert.match(sql, /constraint program_flow_steps_due_only_required check \(due_on is null or required\)/);
  assert.match(sql, /constraint program_flow_steps_view_known check \(view_key = any \(public\.program_view_keys\(\)\)\)/);
});

test("Datenbank: Erinnerungen nur im Lauf mit Dienstschluessel, Mail nur mit Opt-in, Erinnern einmal je Woche, Stand ohne Namen", () => {
  assert.match(sql, /revoke all on function public\.prepare_program_step_reminders\(integer\) from public, anon, authenticated;/);
  const prep = fn("prepare_program_step_reminders");
  assert.match(prep, /s\.required and s\.due_on in \(v_today, v_today \+ 7\)/);
  assert.match(prep, /public\.team_program_is_active\(tp\.id\)/);
  assert.match(prep, /wants_email_channel\(r\.user_id, 'program_update'\)/);
  const nudge = fn("nudge_program_team");
  assert.match(nudge, /can_manage_team_program\(p_program_id\)/);
  assert.match(nudge, /interval '7 days'/);
  const status = fn("get_program_flow_status");
  assert.match(status, /is_team_program_staff\(p_program_id\)/);
  assert.match(status, /if not public\.can_manage_team_program\(p_program_id\) then/);
  assert.doesNotMatch(status, /display_name|email|name/);
  for (const helper of ["program_flow_views(uuid)", "program_step_done(uuid, uuid, text)", "program_set_views(uuid, text[])", "program_apply_view_consents(uuid)"]) {
    assert.ok(sql.includes(`revoke all on function public.${helper} from public, anon, authenticated;`), helper);
  }
});

test("Oberflaeche: Founder sehen Haekchen statt Zahl, Accelerator ohne Ampel und Rangfolge; Code und Link nutzen den Ablauf", () => {
  const card = code("src/features/advisor/ProgramFlowCard.tsx");
  assert.doesNotMatch(card, /percent|Prozent|von \{|of \{|score/i);
  assert.match(card, /consentProgramViewsAction/);
  const status = code("src/features/advisor/ProgramFlowStatus.tsx");
  assert.doesNotMatch(status, /sort\(|rank|percent|score/i);
  assert.match(status, /status\.nudgeAllowed/);
  const actions = code("src/features/advisor/teamProgramActions.ts");
  assert.equal((actions.match(/const views = await viewsForOrg\(client, orgId, formData\);/g) ?? []).length, 2);
  const section = code("src/features/advisor/OrgTeamProgramsSection.tsx");
  // Seit den benannten Ablaeufen (02.12.2026): Auswahl des Ablaufs statt Ankreuzen, sobald es Ablaeufe gibt.
  // Mit Vorschau (02.12.2026): beim Waehlen des Ablaufs stehen die Schritte samt Pflicht/optional darunter.
  assert.equal((section.match(/flows\.length > 0 \? <ProgramFlowChooser flows=\{flows\} steps=\{flowSteps\} locale=\{locale\} idPrefix="(invite|code)" editHref=\{`[^`]*tab=flow`\} \/> : <ProgramViewsPicker/g) ?? []).length, 2);
  const preview = code("src/features/advisor/ProgramFlowPreviewSelect.tsx");
  assert.match(preview, /steps\.filter\(\(s\) => s\.required\)/);
  assert.match(preview, /steps\.filter\(\(s\) => !s\.required\)/);
  assert.match(preview, /name="flowId"/);
  // Nur Anzeige: nichts ausser der gewaehlten Ablauf-Nummer wird abgeschickt.
  assert.equal((preview.match(/name="/g) ?? []).length, 1);
  assert.match(code("src/app/(product)/advisor/organisation/page.tsx"), /<OrgTeamProgramsSection flows=\{flows\} flowSteps=\{flowSteps\}/);
  // Der Ablauf-Editor bietet jeden Programmbereich an, auch die neueren (Emotionale Kompetenzen).
  assert.match(code("src/features/advisor/ProgramFlowEditor.tsx"), /PROGRAM_VIEWS\.filter\(\(view\) => !steps\.some/);
  const programm = code("src/app/(product)/programm/page.tsx");
  assert.ok(programm.indexOf("<ProgramFlowCard") < programm.indexOf("<ProgramTodoCard"), "Ablauf ersetzt die Haekchenliste");
  const cron = code("src/app/api/cron/connect-suggestions/route.ts");
  assert.match(cron, /runProgramStepReminders\(\)/);
});

test("Texte: beide Sprachen gleich aufgebaut; die Mail nennt weder Team noch Organisation noch Schritt", () => {
  const de = JSON.parse(readFileSync("messages/de/advisor.json", "utf8")).programFlow;
  const en = JSON.parse(readFileSync("messages/en/advisor.json", "utf8")).programFlow;
  const keys = (o: Record<string, unknown>, prefix = ""): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`]));
  assert.deepEqual(keys(de).sort(), keys(en).sort());
  assert.doesNotMatch(JSON.stringify(de) + JSON.stringify(en), /%|Score|Ampel|traffic light|Rangliste|ranking/i);
  const mail = code("src/features/email/emailMessages.ts");
  const block = mail.slice(mail.indexOf("program_step: {"), mail.indexOf("program_update: {", mail.indexOf("program_step: {")));
  assert.doesNotMatch(block, /\$\{/);
});

test("Emotionale Kompetenzen im Programm: optional, Beta vor der Zustimmung, sechs Bereiche, nie Belastung, Vertrauen oder Kontrollfragen", () => {
  const ek = readFileSync("../supabase/migrations/20270605120000_program_emotional.sql", "utf8").replace(/^\s*--.*$/gm, "");
  const read = ek.slice(ek.indexOf("function public.get_program_person_emotional("));
  assert.match(read, /program_viewer_sees\(p_person_id, 'emotional'\)/);
  assert.match(read, /in \('WAHR','REG','KON','FB','REF','UNS'\)/);
  assert.doesNotMatch(read, /ec_strain_answers|'VER'|'QC'|'BEL'/);
  // Korrektur am Ablauf: nachtraegliche Zustimmung steht auch in der Zustimmungsliste der Personen.
  assert.match(ek, /update public\.team_program_consents c\s+set views =/);
  const notice = code("src/features/advisor/ProgramViewsNotice.tsx");
  assert.match(notice, /views\.includes\("emotional"\) \?/);
  for (const loc of ["de", "en"]) {
    const a = JSON.parse(readFileSync(`messages/${loc}/advisor.json`, "utf8")).teamProgram;
    assert.match(a.views.items.emotional.title, /Beta/);
    assert.match(a.viewsNotice.emotionalBeta, loc === "de" ? /Testphase[\s\S]*nie/ : /test phase[\s\S]*never/);
    const p = JSON.parse(readFileSync(`messages/${loc}/emotional.json`, "utf8")).report.program;
    // Dritte Person: die Sicht des Programms spricht nie mit "du".
    assert.doesNotMatch(JSON.stringify(p), loc === "de" ? /\bdu\b|\bdein/i : /\byou\b|\byour\b/i);
  }
  // Die Programmansicht zeigt Staerke und Grenze je Vorgehensweise: auch diese Saetze ohne direkte Anrede.
  for (const loc of ["de", "en"]) {
    const fam = JSON.parse(readFileSync(`messages/${loc}/emotional.json`, "utf8")).report.families;
    for (const [f, v] of Object.entries(fam) as [string, { strength: string; limit: string }][]) {
      assert.doesNotMatch(`${v.strength} ${v.limit}`, loc === "de" ? /\b(du|dein\w*|dich|dir)\b/i : /\b(you|your\w*)\b/i, `${loc} ${f}`);
    }
  }
  const view = code("src/features/reporting/emotional/EcProgramView.tsx");
  assert.doesNotMatch(view, /strain|VER-|percent|score/i);
  assert.match(view, /<EcBetaNote /);
});

test("Zustimmungsliste: jeder Bereich mit erklaerendem Satz, Teamvergleich nennt Faehigkeiten je Person, neue Textfassung", () => {
  const notice = code("src/features/advisor/ProgramViewsNotice.tsx");
  assert.equal((notice.match(/tv\(`items\.\$\{view\}\.hint`\)/g) ?? []).length, 2, "Person und Team");
  const de = JSON.parse(readFileSync("messages/de/advisor.json", "utf8")).teamProgram.views.items.team_compare.hint;
  const en = JSON.parse(readFileSync("messages/en/advisor.json", "utf8")).teamProgram.views.items.team_compare.hint;
  assert.match(de, /je Person[\s\S]*Fähigkeiten[\s\S]*verantworten/);
  assert.match(en, /per person[\s\S]*skills[\s\S]*own/);
  assert.match(readFileSync("../supabase/migrations/20270606120000_program_consent_text_v2.sql", "utf8"), /new\.text_version := 'program-views-2026-12-02'/);
});

test("Benannte Ablaeufe je Batch: Team bleibt an seinem Ablauf, Aenderungen bleiben im Ablauf, Auswahl beim Code und Link", () => {
  const sql = readFileSync("../supabase/migrations/20270607120000_program_flows_named.sql", "utf8").replace(/^\s*--.*$/gm, "");
  // Bestehendes wird "Standard"; ohne eigenen Ablauf gilt der Standard.
  assert.match(sql, /insert into public\.program_flows \(org_id, name, is_default\)\s+select distinct s\.org_id, 'Standard', true/);
  assert.match(sql, /select coalesce\(tp\.flow_id, public\.program_default_flow\(tp\.org_id\)\)/);
  // Beitritt merkt sich den Ablauf in allen drei Wegen.
  assert.equal((sql.match(/views, flow_id\)/g) ?? []).length, 3);
  // Speichern trifft nur Codes, Links und Teams DIESES Ablaufs.
  const save = sql.slice(sql.indexOf("function public.save_program_flow_steps("), sql.indexOf("function public.save_program_flow(p_org_id"));
  assert.equal((save.match(/coalesce\([ci]\.flow_id, public\.program_default_flow\([ci]\.org_id\)\) = f\.id/g) ?? []).length, 2);
  assert.match(save, /public\.program_flow_of\(tp\.id\) = f\.id/);
  // Keine uebernommene Funktion liest mehr den Ablauf der Organisation statt des Programms.
  const copied = sql.slice(sql.indexOf("Bestehende Funktionen"));
  assert.doesNotMatch(copied, /s\.org_id = p\.org_id|program_flow_views\(p\.org_id\)/);
  const actions = code("src/features/advisor/teamProgramActions.ts");
  assert.equal((actions.match(/rpc\("assign_program_flow"/g) ?? []).length, 2, "Code und Teamlink");
  const list = code("src/features/advisor/OrgTeamProgramsSection.tsx");
  assert.match(list, /data-code-flow/);
  assert.match(list, /flows\.length > 0 && !invite\.teamFormed \?/);
});

test("Entwurf B (03.12.2026): der Programmablauf wird unter Einstellungen bearbeitet, beim Einladen steht nur eine Zeile", () => {
  const page = code("src/app/(product)/advisor/organisation/page.tsx");
  // Eigener Reiter in der Gruppe Einstellungen; Einladen ist eine eigene Gruppe mit dem Reiter enroll.
  assert.match(page, /\{ key: "invite", tabs: \["enroll"\] \}/);
  assert.match(page, /\{ key: "setup", tabs: \["flow", "page", "features", "members", "access", "profile"\] \}/);
  assert.match(page, /tab === "flow" && canTeams \? \(\s*<ProgramFlowSection/);
  // Beim Einladen: nur die Zeile mit dem geltenden Ablauf und der Weg zum Aendern - der Editor steht dort nicht mehr.
  const enroll = page.slice(page.indexOf("data-flow-summary") - 200, page.indexOf("data-flow-summary") + 900);
  assert.match(enroll, /programFlow\.currentLine/);
  assert.match(enroll, /tab=flow/);
  assert.equal((page.match(/<ProgramFlowSection/g) ?? []).length, 1);
  // Speichern, Anlegen, Loeschen kommen in den Reiter Programmablauf zurueck; das Zuweisen zu einem Code bleibt beim Einladen.
  const actions = code("src/features/advisor/programFlowActions.ts");
  assert.match(actions, /tab=flow\$\{extra\}#programmablauf/);
  assert.match(actions, /const back = `\/advisor\/organisation\?org=\$\{encodeURIComponent\(orgId\)\}&tab=enroll`;/);
  assert.match(code("src/features/advisor/ProgramFlowSection.tsx"), /tab=flow`;/);
  for (const locale of ["de", "en"]) {
    const messages = JSON.parse(readFileSync(`messages/${locale}/advisor.json`, "utf8"));
    for (const key of ["currentLine", "currentLineNone", "changeInSettings"]) assert.ok(messages.programFlow[key], `${locale} ${key}`);
  }
});
