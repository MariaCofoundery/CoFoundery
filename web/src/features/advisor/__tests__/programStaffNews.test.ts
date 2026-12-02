import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEAM_NEWS_KINDS, programIdOfPath } from "@/features/advisor/teamNewsData";
import { IN_APP_NOTICE_KINDS } from "@/features/notifications/inAppNotice";

/**
 * "Neu bei deinen Teams" (02.12.2026, Etappe 3): Hinweise fuer die Begleitung bei Aktivwerden, Teamvergleich bereit, bestaetigter Vereinbarung,
 * Frist vorbei. Nur fuer aktive Programme, einmal je Ereignis, nie Inhalte; Anzeige auf der Startseite, im Postfach und in der Morgenuebersicht.
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const sql = readFileSync("../supabase/migrations/20270609120000_program_staff_news.sql", "utf8").replace(/^\s*--.*$/gm, "");

test("Arten: alle in der Hinweisliste, in beiden Sprachen mit Satz und Bezeichnung", () => {
  for (const kind of TEAM_NEWS_KINDS) assert.ok((IN_APP_NOTICE_KINDS as readonly string[]).includes(kind), kind);
  for (const loc of ["de", "en"]) {
    const notices = JSON.parse(readFileSync(`messages/${loc}/notices.json`, "utf8")).kinds;
    const news = JSON.parse(readFileSync(`messages/${loc}/advisor.json`, "utf8")).teamNews;
    for (const kind of TEAM_NEWS_KINDS) {
      assert.equal(typeof notices[kind], "string", `${loc} notices ${kind}`);
      assert.equal(typeof news.kinds[kind], "string", `${loc} teamNews ${kind}`);
    }
    // Ein Hinweis nennt nie Inhalte, Prozent oder Wertung.
    assert.doesNotMatch(JSON.stringify(news) + JSON.stringify(TEAM_NEWS_KINDS.map((k) => notices[k])), /%|Score|Ampel/i);
  }
});

test("Pfad: das Team kommt aus dem Link, nie aus fremden Adressen", () => {
  assert.equal(programIdOfPath("/advisor/teams/e9600000-0000-4000-8000-0000000000c0/setup"), "e9600000-0000-4000-8000-0000000000c0");
  assert.equal(programIdOfPath("/advisor/teams/e9600000-0000-4000-8000-0000000000c0"), "e9600000-0000-4000-8000-0000000000c0");
  assert.equal(programIdOfPath("/teams/e9600000-0000-4000-8000-0000000000c0/setup"), null);
  assert.equal(programIdOfPath("/advisor/teams/nope"), null);
});

test("Datenbank: nur Begleitung, einmal je Ereignis, Altbestand wird nur abgestempelt, Lauf nur mit Dienstschluessel", () => {
  assert.match(sql, /m\.role in \('owner', 'coordinator'\)/);
  assert.match(sql, /primary key \(program_id, kind, ref\)/);
  assert.match(sql, /select public\.prepare_program_staff_news\(false\);/);
  assert.match(sql, /revoke all on function public\.prepare_program_staff_news\(boolean\) from public, anon, authenticated;\s+grant execute on function public\.prepare_program_staff_news\(boolean\) to service_role;/);
  for (const fn of ["program_staff_user_ids(uuid)", "program_staff_news_emit(uuid, text, text, text, boolean)"]) {
    assert.ok(sql.includes(`revoke all on function public.${fn} from public, anon, authenticated;`), fn);
  }
  // Nur aktive Programme und nur Bereiche auf der Liste; beendete nie.
  assert.match(sql, /public\.team_program_is_active\(new\.id\)/);
  assert.match(sql, /'setup' = any \(tp\.views\) and public\.team_program_is_active\(tp\.id\)/);
  assert.match(sql, /tp\.status = 'active' and tp\.access_ends_at > pg_catalog\.now\(\) and public\.team_program_is_active\(tp\.id\)/);
  // Hinweise tragen nur einen Pfad, nie einen Text.
  assert.doesNotMatch(sql.slice(sql.indexOf("function public.program_staff_news_emit")), /note|working_note|body/);
});

test("Oberflaeche: Block auf der Startseite der Begleitung, Cron-Lauf vor der Morgenuebersicht, ohne Neues nichts", () => {
  const page = code("src/app/(product)/advisor/dashboard/page.tsx");
  assert.match(page, /<TeamNews \{\.\.\.\(await getTeamNews\(client\)\)\}/);
  assert.match(code("src/features/advisor/TeamNews.tsx"), /if \(items\.length === 0\) return null;/);
  const cron = code("src/app/api/cron/connect-suggestions/route.ts");
  assert.ok(cron.indexOf("runProgramStaffNews()") < cron.indexOf("runNotificationDigests()"), "vor der Morgenuebersicht");
  assert.match(cron, /programNews\.ok/);
  // Der Lauf liest nur das Ergebnis einer Zahl und legt selbst nichts an.
  assert.doesNotMatch(code("src/features/advisor/programStaffNews.ts"), /\.(insert|update|upsert|delete)\(/);
});
