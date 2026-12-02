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
  assert.equal((section.match(/flow\.length > 0 \? <ProgramFlowSummary flow=\{flow\} \/> : <ProgramViewsPicker/g) ?? []).length, 2);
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
