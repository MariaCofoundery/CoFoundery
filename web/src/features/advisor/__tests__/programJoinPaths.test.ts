import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * Beitritt per Programmcode und per Teamlink (02.12.2026). Befund: neue Konten scheiterten am Code ("not_a_founder"), der
 * Einladungslink war fuer Personen ohne Team eine Sackgasse. Entscheidungen (Maria): Founder-Rolle beim Anlegen/Beitreten,
 * Code = jedes Team legt sich selbst an, Link = genau ein Team (hoechstens vier), jede Person stimmt selbst zu.
 */
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const sql = readFileSync("../supabase/migrations/20270602120000_program_join_paths.sql", "utf8").replace(/^\s*--.*$/gm, "");
const msgs = (loc: string) => JSON.parse(readFileSync(`messages/${loc}/advisor.json`, "utf8")).teamProgram;

test("Datenbank: Rolle nur nach gueltigem Code bzw. Link, interne Helfer, Teamgrenze vier, eigene Zustimmung", () => {
  // Code: erst pruefen, dann Rolle und Team - ein falscher Code legt weder Rolle noch Team an.
  const codeFn = sql.slice(sql.indexOf("function public.create_team_for_program_code"), sql.indexOf("alter table public.team_program_invites"));
  assert.ok(codeFn.indexOf("return null;") < codeFn.indexOf("program_ensure_founder_role"));
  assert.match(codeFn, /raise exception 'team_program_code_invalid'/);
  assert.doesNotMatch(codeFn, /create_solo_venture/);
  // Link: erst die Einladung sperren und pruefen, Teamgrenze vor der Rolle.
  const join = sql.slice(sql.indexOf("function public.join_team_program_invite"), sql.indexOf("drop function public.list_team_program_invites"));
  assert.ok(join.indexOf("for update;") < join.indexOf("program_ensure_founder_role"));
  assert.ok(join.lastIndexOf(">= 4") < join.lastIndexOf("program_ensure_founder_role"));
  assert.equal((join.match(/insert into public\.team_program_consents/g) ?? []).length, 2, "erste Person und jede weitere stimmt selbst zu");
  assert.match(join, /team_program_try_activate/);
  for (const helper of ["program_ensure_founder_role(uuid)", "program_create_team(uuid, text)"]) {
    assert.ok(sql.includes(`revoke all on function public.${helper} from public, anon, authenticated;`), helper);
    assert.ok(!sql.includes(`grant execute on function public.${helper}`), helper);
  }
  for (const fn of ["get_team_program_invite(text)", "join_team_program_invite(text, text)"]) {
    assert.ok(sql.includes(`revoke all on function public.${fn} from public, anon;`), fn);
  }
  // Die Einladungsseite nennt keine Personen.
  const info = sql.slice(sql.indexOf("function public.get_team_program_invite"), sql.indexOf("function public.join_team_program_invite"));
  assert.doesNotMatch(info, /display_name|email|profiles/);
});

test("Code-Seite: zuerst ein eigenes Team mit Pflichtnamen, bestehende Teams nur als Alternative", () => {
  const page = code("src/app/(product)/programm/code/[code]/page.tsx");
  assert.ok(page.indexOf("createTeamForProgramCodeAction}") < page.indexOf("startTeamProgramByCodeAction}"));
  assert.match(page, /name="teamName" required maxLength=\{60\}/);
  assert.doesNotMatch(page, /newTeamNeedsFounder/);
  const actions = code("src/features/advisor/teamProgramActions.ts");
  assert.match(actions, /if \(!teamName\) redirect\(`\/programm\/code\/\$\{code\}\?fehler=name`\)/);
});

test("Einladungsseite: Team anlegen oder beitreten, Liste vor der Zustimmung, keine anderen Teams, klare Zustaende", () => {
  const page = code("src/app/(product)/programm/einladung/[token]/page.tsx");
  assert.ok(page.indexOf("<ProgramViewsNotice ") < page.indexOf("joinTeamProgramInviteAction}"));
  assert.ok(page.indexOf("<ProgramViewsNotice ") < page.indexOf("startTeamProgramAction}"));
  for (const state of ["invalid", "member", "full", "join", "create"]) assert.match(page, new RegExp(`"${state}"`), state);
  // Bestehende eigene Teams nur, solange aus dem Link noch kein Team entstanden ist.
  assert.match(page, /invite && !invite\.teamFormed \? await getTeamProgramInviteOptions/);
});

test("Texte: alle Zustaende und Fehler in beiden Sprachen, keine Bewertung", () => {
  for (const loc of ["de", "en"]) {
    const t = msgs(loc);
    for (const key of ["inviteLabelHint", "inviteTeamOpen", "inviteTeamFormed", "codeNewTitle", "codeExistingTitle", "codeExistingText", "linkNewTeam", "linkNewTeamNoName", "linkJoin", "linkJoinButton", "linkPrivacy", "linkMember", "linkFull", "linkExistingTitle", "linkExistingText", "toProgram"]) {
      assert.equal(typeof t[key], "string", `${loc} ${key}`);
    }
    for (const key of ["voll", "ungueltig", "schon", "name", "allgemein"]) assert.equal(typeof t.joinError[key], "string", `${loc} joinError.${key}`);
    assert.match(t.linkJoin, /\{count\}/);
    assert.doesNotMatch(JSON.stringify(t), /score|kompatib|compatib/i);
  }
});

test("Teamlink: derselbe Ja-Schritt wie auf /join - Liste vor dem Knopf, Textfassung, nur beim tatsaechlichen Beitritt", () => {
  const page = code("src/app/(product)/programm/einladung/[token]/page.tsx");
  assert.match(page, /getTranslations\("invite\.join\.choice"\)/);
  assert.ok(page.indexOf("data-team-share-consent") < page.indexOf("<SubmitButton label={invite.teamFormed"), "Liste vor dem Knopf");
  for (const key of ["listTitle", "items.${key}", "note"]) assert.ok(page.includes(`tJoin(${key.includes("$") ? "`" + key + "`" : `"${key}"`})`), key);
  const actions = code("src/features/advisor/teamProgramActions.ts");
  assert.match(actions, /p_share_text_version: TEAM_LINK_CONSENT_TEXT_VERSION/);
  const share = readFileSync("../supabase/migrations/20270603120000_program_team_link_share.sql", "utf8").replace(/^\s*--.*$/gm, "");
  assert.match(share, /raise exception 'team_share_consent_required'/);
  // Zweimal: erste Person und neues Mitglied - nie fuer jemanden, der schon Mitglied ist.
  assert.equal((share.match(/perform public\.consent_team_share_on_join\(v_team, p_share_text_version\)/g) ?? []).length, 2);
  const joinerBlock = share.slice(share.indexOf("if not exists (select 1 from public.founder_team_members m where m.team_id = v_team and m.user_id = v_user)"));
  assert.ok(joinerBlock.indexOf("consent_team_share_on_join") < joinerBlock.indexOf("end if;\n  insert into public.team_program_consents"));
});
