import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

test("the entry asks for the code of conduct first, then (only if unknown) where someone came from, then the journey", () => {
  const page = read("src/app/welcome/reise/page.tsx");
  const program = page.indexOf("<ProgramEntryWelcome");
  const kodex = page.indexOf("<KodexStep");
  const source = page.indexOf("<SourceStep");
  const journey = page.indexOf("<ProfileJourney");
  assert.ok(program > 0 && kodex > program && source > kodex && journey > source, "order: programme welcome, Kodex, source, journey");
  assert.match(page, /!gate\.kodexAccepted \? \(\s*<KodexStep/u);
  assert.match(page, /!gate\.sourceKnown && !orgInvite/u, "no source question after an organisation invitation");
});

test("a programme entry shows the code of conduct on the welcome page, not as a step before it", () => {
  const page = read("src/app/welcome/reise/page.tsx");
  assert.match(page, /kodex=\{gate\.kodexAccepted \? null : <KodexList compact \/>\}/u);
  const view = read("src/features/profile/journey/ProgramEntryWelcome.tsx");
  assert.match(view, /\{kodex \? <input type="hidden" name="kodex" value="1" \/> : null\}/u);
  assert.match(view, /kodex \? t\("buttonWithKodex"\) : t\("button"\)/u);
  const actions = read("src/features/personalInvite/entryActions.ts");
  const combined = actions.slice(actions.indexOf("export async function completeProgramEntryAction"));
  assert.match(combined, /formData\.get\("kodex"\)[\s\S]*rpc\("accept_community_code"[\s\S]*rpc\("set_my_signup_source", \{ p_source: "program" \}\)[\s\S]*return completeJourneyAction\(formData\)/u,
    "Kodex recorded on its own, source 'program', then the usual completion");
  assert.doesNotMatch(combined.slice(0, combined.indexOf("\n}\n")), /program_code|team_share|consent_events/u, "the Kodex is no programme consent");
});

test("the entry shows the code of conduct compact: seven headings, each sentence to open, the full version linked", () => {
  const list = read("src/features/kodex/KodexList.tsx");
  assert.match(list, /<details/u);
  assert.match(list, /<summary/u);
  const step = read("src/features/personalInvite/KodexStep.tsx");
  assert.match(step, /<KodexList compact \/>/u);
  assert.match(step, /href="\/kodex"/u);
  assert.match(read("src/app/kodex/page.tsx"), /<KodexList \/>/u, "the Kodex page keeps the full text");
});

test("reading the gate never blocks someone because of a read error", () => {
  const gate = read("src/features/personalInvite/entryGate.ts");
  assert.match(gate, /accepted === null \|\| accepted\.error \? true/u);
  assert.match(gate, /source === null \|\| source\.error \? true/u);
});

test("accepting the code of conduct stores the current version; an organisation invitation also fixes the source", () => {
  const actions = read("src/features/personalInvite/entryActions.ts");
  assert.match(actions, /rpc\("accept_community_code", \{ p_text_version: KODEX_TEXT_VERSION \}\)/u);
  assert.doesNotMatch(actions, /entry\.kind !== "advisor-org"/u, "an organisation invitation also fixes the source (programme, accelerator or university)");
  assert.match(actions, /rpc\("set_my_signup_source", \{ p_source: "program" \}\)/u);
});

test("the source question is voluntary, offers a fixed list of ways, and never lists or asks for people", () => {
  const step = read("src/features/personalInvite/SourceStep.tsx");
  assert.match(step, /formAction=\{skipSignupSourceAction\} formNoValidate/u, "skipping must not be blocked by the required choice");
  assert.doesNotMatch(step, /<select/u, "no drop-down of people");
  assert.doesNotMatch(step, /<textarea/u);
  const textInputs = step.match(/type="text"/gu) ?? [];
  assert.equal(textInputs.length, 1, "the only text field is the optional invitation code");
  assert.match(step, /name="inviteCode"/u);
  const actions = read("src/features/personalInvite/entryActions.ts");
  assert.match(actions, /source === "invite" \? normalizeInviteCode/u, "a code only counts with the answer 'invited'");
  assert.match(actions, /p_source: "skipped"/u);
});

test("the answers match what the database accepts (skipped aside)", () => {
  const step = read("src/features/personalInvite/SourceStep.tsx");
  const options = (step.match(/SOURCE_OPTIONS = \[([^\]]+)\]/u)?.[1] ?? "").match(/"([a-z_]+)"/gu)?.map((value) => value.replaceAll('"', "")) ?? [];
  const migration = read("../supabase/migrations/20270626120000_invite_links_signup_source.sql");
  const allowed = (migration.match(/constraint signup_sources_source check \(source in \(([^)]+)\)/u)?.[1] ?? "").match(/'([a-z_]+)'/gu)?.map((value) => value.replaceAll("'", "")) ?? [];
  assert.ok(options.length === 8, "eight answers");
  for (const option of options) assert.ok(allowed.includes(option), `${option} is accepted by the database`);
  assert.ok(allowed.includes("skipped"));
});

test("German and English have the same texts for the entry steps", () => {
  const keys = (value: unknown, prefix = ""): string[] =>
    value && typeof value === "object"
      ? Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => keys(child, `${prefix}${key}.`))
      : [prefix];
  const de = JSON.parse(read("messages/de/profile.json")).journey.entry;
  const en = JSON.parse(read("messages/en/profile.json")).journey.entry;
  assert.deepEqual(keys(de).sort(), keys(en).sort());
  const kodexDe = JSON.parse(read("messages/de/common.json")).kodex;
  const kodexEn = JSON.parse(read("messages/en/common.json")).kodex;
  assert.deepEqual(keys(kodexDe).sort(), keys(kodexEn).sort());
  assert.equal(Object.keys(kodexDe.items).length, 7, "seven sentences");
});

test("the link card shows inviters only clicks and sign-ups, never names, never activity, and no card during a running programme", () => {
  const panel = read("src/features/personalInvite/InviteLinkPanel.tsx");
  assert.match(panel, /link\.clicks/u);
  assert.match(panel, /link\.signups/u);
  const panelCode = panel.replace(/\/\*[\s\S]*?\*\//gu, "");
  assert.doesNotMatch(panelCode, /active|aktiv|inviter|invitee/iu, "no activity, no names of invited people");
  const messages = JSON.parse(read("messages/de/invite.json")).personal.link as Record<string, string>;
  assert.deepEqual(
    Object.keys(messages).filter((key) => /^(clicks|signups|signupsHidden)$/u.test(key)),
    ["clicks", "signups", "signupsHidden"],
    "the numbers shown are clicks and sign-ups"
  );
  const data = read("src/features/personalInvite/inviteLinkData.ts");
  assert.match(data, /rpc\("get_my_invite_stats"\)/u);
  const cards = read("src/features/personalInvite/StartInviteCards.tsx");
  assert.match(cards, /if \(link\.state !== "ok"\) return null/u, "paused, blocked or failed: no card");
  assert.match(cards, /if \(await hasAcceptedKodex\(client, KODEX_TEXT_VERSION\)\) return null/u);
});

test("the link appears on the start page, in the account and on the advisor page, and the start page hint is not mandatory yet", () => {
  assert.match(read("src/app/(product)/dashboard/page.tsx"), /<InviteLinkCard client=\{supabase\} \/>/u);
  assert.match(read("src/app/(product)/dashboard/page.tsx"), /<KodexReminderCard client=\{supabase\} \/>/u);
  const account = read("src/app/(product)/account/page.tsx");
  assert.match(account, /id="einladen"/u);
  assert.match(account, /showInviteSection \? \[\{ id: "einladen"/u, "no menu entry without a link");
  const advisor = read("src/app/(product)/advisor/einladen/page.tsx");
  assert.match(advisor, /way === "network" \?[\s\S]*<InviteLinkPanel link=\{inviteLink\} \/>/u);
  assert.match(advisor, /way === "colleague" \?[\s\S]*copyOnly withStats=\{false\}/u);
  assert.match(advisor, /WAYS = \["person", "network", "colleague", "round", "program"\]/u, "the team survey stays as a way");
});

test("the name switch only changes the switch and nothing else", () => {
  const action = read("src/features/personalInvite/inviteLinkActions.ts");
  assert.match(action, /rpc\("set_my_invite_name_visibility", \{ p_show: show === true \}\)/u);
  assert.match(read("src/features/personalInvite/NameVisibilityToggle.tsx"), /setChecked\(!next\)/u, "a failed save puts the switch back");
});

test("German and English have the same texts for the link card, the reminder and the Kodex page", () => {
  const keys = (value: unknown, prefix = ""): string[] =>
    value && typeof value === "object"
      ? Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => keys(child, `${prefix}${key}.`))
      : [prefix];
  const de = JSON.parse(read("messages/de/invite.json")).personal;
  const en = JSON.parse(read("messages/en/invite.json")).personal;
  assert.deepEqual(keys(de).sort(), keys(en).sort());
  const adviceDe = JSON.parse(read("messages/de/advisor.json")).area.invite.ways;
  const adviceEn = JSON.parse(read("messages/en/advisor.json")).area.invite.ways;
  assert.deepEqual(keys(adviceDe).sort(), keys(adviceEn).sort());
});

test("the admin page is for platform admins only, lists no invited people and ranks nobody", () => {
  const page = read("src/app/(product)/admin/herkunft/page.tsx");
  assert.match(page, /await requirePlatformAdmin\(\)/u);
  assert.match(page, /rpc\("admin_signup_sources"/u);
  assert.doesNotMatch(page, /from\("signup_sources"\)|from\("invite_links"\)/u, "no direct table reads");
  const pageCode = page.replace(/\/\*[\s\S]*?\*\//gu, "");
  assert.doesNotMatch(pageCode, /sort\(|\.toSorted\(|rank|Rang/iu, "the page does not re-sort by numbers");
  assert.match(read("src/features/personalInvite/adminActions.ts"), /await requirePlatformAdmin\(\)/u);
  const migration = read("../supabase/migrations/20270626120000_invite_links_signup_source.sql");
  assert.match(migration, /order by lower\(t\.name\), t\.link_id/u, "inviters come sorted by name");
  assert.match(read("src/features/admin/AdminOverview.tsx"), /\["\/admin\/herkunft", "origin"\]/u);
  assert.match(read("src/features/navigation/productChromePath.ts"), /pathname === "\/admin\/herkunft"/u);
});

test("the privacy statement describes the invitation link, the origin question and the Kodex truthfully", () => {
  const page = read("src/app/datenschutz/page.tsx");
  const start = page.indexOf('<BulletSection number="14b"');
  const end = page.indexOf('<BulletSection number="15"');
  assert.ok(start > 0 && end > start, "section 14b stands between 14 and 15");
  const section = page.slice(start, end);
  assert.match(section, /kein Cookie/u);
  assert.match(section, /nie Namen und nie, ob Eingeladene aktiv geworden sind/u);
  assert.match(section, /ab drei/u);
  assert.match(section, /ohne IP-Adresse/u);
  assert.match(section, /keine Liste von Mitgliedern/u);
});

test("the classic entry cannot be used to get around the code of conduct and the source question", () => {
  const welcome = read("src/app/welcome/page.tsx");
  assert.match(welcome, /wantsClassic && entryGateOpen\(await getEntryGate\(supabase\), orgInvite\)/u);
  assert.match(welcome, /redirect\(`\/welcome\/reise\?\$\{query\.toString\(\)\}`\)/u);
  assert.ok(welcome.indexOf("entryGateOpen(") < welcome.indexOf("<ProfileBasicsForm"), "the gate comes before the form");
  const reise = read("src/app/welcome/reise/page.tsx");
  assert.match(reise, /params\.classic === "1" \|\| !isProfileJourneyEnabled\(\)/u, "after the gate the classic entry gets its person back");
  assert.match(reise, /redirect\(`\/welcome\?\$\{query\.toString\(\)\}`\)/u);
  assert.match(read("src/features/personalInvite/entryActions.ts"), /formData\.get\("classic"\)/u, "the flag survives both steps");
  assert.match(read("src/features/personalInvite/KodexStep.tsx"), /name="classic"/u);
  assert.match(read("src/features/personalInvite/SourceStep.tsx"), /name="classic"/u);
  const gate = read("src/features/personalInvite/entryGate.ts");
  assert.match(gate, /export function entryGateOpen\(gate: EntryGate, orgInvite: boolean\)/u);
});
