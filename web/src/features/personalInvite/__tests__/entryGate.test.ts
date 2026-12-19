import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

test("the entry asks for the code of conduct first, then (only if unknown) where someone came from, then the journey", () => {
  const page = read("src/app/welcome/reise/page.tsx");
  const kodex = page.indexOf("<KodexStep");
  const source = page.indexOf("<SourceStep");
  const journey = page.indexOf("<ProgramEntryWelcome");
  assert.ok(kodex > 0 && source > kodex && journey > source, "order: Kodex, Herkunft, Reise");
  assert.match(page, /!gate\.kodexAccepted/u);
  assert.match(page, /!gate\.sourceKnown/u);
});

test("reading the gate never blocks someone because of a read error", () => {
  const gate = read("src/features/personalInvite/entryGate.ts");
  assert.match(gate, /accepted === null \|\| accepted\.error \? true/u);
  assert.match(gate, /source === null \|\| source\.error \? true/u);
});

test("accepting the code of conduct stores the current version; a program entry also fixes the source", () => {
  const actions = read("src/features/personalInvite/entryActions.ts");
  assert.match(actions, /rpc\("accept_community_code", \{ p_text_version: KODEX_TEXT_VERSION \}\)/u);
  assert.match(actions, /entry\.kind !== "advisor-org"/u, "an organisation invitation is not a programme entry");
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
