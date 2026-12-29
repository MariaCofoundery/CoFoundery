import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { CHECK_EVENTS, EMPTY_STATE, type CheckState } from "@/features/frictionCheck/model";
import { buildFrictionResultMail, MAIL_WHY } from "@/features/frictionCheck/resultMail";
import { funnel, MIN_CELL, parseStats, stageBars, worldSplits } from "@/features/frictionCheck/adminStats";

const read = (path: string) => readFileSync(path, "utf8");
const code = (path: string) => read(path).replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

const CLIENT = "src/features/frictionCheck/FrictionCheck.tsx";
const PAGE = "src/app/(marketing)/founder-friction-check/page.tsx";
const ACTIONS = "src/features/frictionCheck/actions.ts";
const CONTENT = "src/features/frictionCheck/content.ts";
const SERVER = "src/features/frictionCheck/server.ts";
const MIGRATION = "../supabase/migrations/20270717120000_founder_friction_check.sql";

// T16: Die Antworten bleiben im Browser - kein Speicher, keine Adresse, kein Protokoll.
test("T16: no storage, no cookies, no answers in the address, no logging", () => {
  const client = code(CLIENT);
  assert.doesNotMatch(client, /localStorage|sessionStorage|document\.cookie|indexedDB/);
  assert.doesNotMatch(client, /router\.(push|replace)|useSearchParams|history\.(push|replace)State|location\.(hash|search)\s*=/);
  for (const file of [CLIENT, ACTIONS, SERVER, "src/features/frictionCheck/model.ts", "src/features/frictionCheck/resultMail.ts"]) {
    assert.doesNotMatch(code(file), /console\.(log|info|warn|error|debug)/, `${file} logs nothing`);
  }
  assert.doesNotMatch(client, /fetch\(/, "the browser talks to the server only through the three actions");
});

test("only three things leave the browser: a counter name, consented answers, the mail form", () => {
  const client = code(CLIENT);
  assert.match(client, /countFrictionEventAction\(event\)/);
  assert.match(client, /if \(yes\) void submitFrictionStatsAction\(JSON\.stringify\(state\)\)/, "answers only after yes");
  assert.equal((client.match(/submitFrictionStatsAction\(/g) ?? []).length, 1);
  assert.match(client, /\{wantResult \? <input type="hidden" name="state"/, "the result travels only when the person asks for it by mail");
  const actions = code(ACTIONS);
  assert.match(actions, /if \(isCheckEvent\(event\)\) await countCheckEvent\(event\)/);
  assert.match(actions, /requestPublicNewsletter\(email, "de"\)/, "the newsletter gets the address and the language - nothing from the check");
  assert.match(actions, /const state = parseCheckState\(parsed\)/);
});

test("a failing result mail never blocks or hides the newsletter sign-up (28.12.2026)", () => {
  const actions = code(ACTIONS);
  const body = actions.slice(actions.indexOf("export async function keepInTouchAction"));
  assert.ok(body.indexOf("requestPublicNewsletter(") > 0 && body.indexOf("requestPublicNewsletter(") < body.indexOf("sendResultMail("), "newsletter first");
  assert.doesNotMatch(body.slice(0, body.indexOf("requestPublicNewsletter(")), /sendResultMail/);
  assert.match(body, /newsletter === "sent" \? \{ status: "done", \.\.\.base, resultFailed: true \}/, "newsletter ok + result failed = done, with a note");
  assert.match(body, /status: newsletter, \.\.\.base, resultSent: result === "sent"/, "newsletter failed: say the result is out, do not send it twice");
  const client = code(CLIENT);
  assert.match(client, /if \(keep\.resultSent\) setWantResult\(false\)/);
  assert.match(client, /keep\.resultFailed \? `\$\{COPY\.keep\.results\.newsletterSent\} \$\{COPY\.keep\.results\.resultFailed\}`/);
});

test("nothing is sent unless ticked: both boxes start empty and the button says what happens (29.12.2026)", () => {
  const client = code(CLIENT);
  assert.match(client, /const \[wantResult, setWantResult\] = useState\(false\)/);
  assert.match(client, /const \[wantNewsletter, setWantNewsletter\] = useState\(false\)/);
  assert.match(client, /wantNewsletter && wantResult \? COPY\.keep\.submitBoth : wantNewsletter \? COPY\.keep\.submitNewsletter : wantResult \? COPY\.keep\.submitResult : COPY\.keep\.submit/);
  const content = read(CONTENT);
  assert.match(content, /bleiben in diesem Browserfenster – außer du lässt dir am Ende dein Ergebnis schicken/, "the landing promise names the one exception");
});

test("the counter names are the same in the code and in the database", () => {
  const sql = read(MIGRATION);
  const block = sql.slice(sql.indexOf("p_event not in ("), sql.indexOf(") then", sql.indexOf("p_event not in (")));
  const inDb = [...block.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(inDb, [...CHECK_EVENTS].sort());
});

test("T15: newsletter and result mail are two separate, unticked-by-default choices", () => {
  const client = code(CLIENT);
  assert.match(client, /useState\(false\);\s*const \[keep/, "the newsletter box starts unticked");
  assert.match(client, /name="want_newsletter"/);
  assert.match(client, /name="want_result"/);
  assert.match(code(ACTIONS), /if \(!wantResult && !wantNewsletter\) return \{ status: "pick"/);
});

test("private preview: not indexed, not in the sitemap, linked only from admin", () => {
  assert.match(code(PAGE), /robots: \{ index: false, follow: false \}/);
  assert.doesNotMatch(read("src/app/sitemap.ts"), /founder-friction-check/);
  const linking: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) { if (name !== "__tests__" && name !== "frictionCheck") walk(path); continue; }
      if (/\.(tsx?|json)$/.test(name) && read(path).includes("/founder-friction-check")) linking.push(path);
    }
  };
  walk("src");
  walk("messages");
  assert.deepEqual(linking.sort(), ["src/app/(product)/admin/friction-check/page.tsx"]);
});

test("T18: the print view shows the result only, without buttons and forms", () => {
  const css = read("src/features/frictionCheck/friction.module.css");
  assert.match(css, /@media print \{[\s\S]*:global\(body\):has\(\.printArea\) div:has\(> main\) > :not\(main\) \{ display: none !important; \}[\s\S]*\.noPrint \{ display: none !important; \}/);
  const client = code(CLIENT);
  for (const cls of ["keep", "stats", "actions", "more", "planEdit"]) assert.match(client, new RegExp(`f\\.${cls}\\} \\$\\{f\\.noPrint\\}|\\$\\{f\\.${cls}\\} \\$\\{f\\.noPrint\\}`), `${cls} is hidden in print`);
  assert.match(client, /window\.print\(\)/);
});

test("the result mail is built from IDs, says why it came, carries no tracking", () => {
  const state: CheckState = { ...EMPTY_STATE, stage: "solo", goal: "goal_outreach", answers: { action: "b3_reibung", identity: "shared_skip" }, focus: "action", need: "reflexion", q1: "b3_q1_ausgang", q2: "b3_q2_frage" };
  const mail = buildFrictionResultMail(state, { checkUrl: "https://made2found.de/founder-friction-check", logoUrl: "https://made2found.de/logo.png", privacyUrl: "https://made2found.de/datenschutz", imprintUrl: "https://made2found.de/impressum", date: "28. Dezember 2026" });
  assert.match(mail.html, /Du bist nicht faul\. Du bist beschäftigt\./, "the core statement leads the mail");
  assert.match(mail.html, /Du möchtest in den nächsten zwei Wochen mit Menschen über dein Angebot sprechen/);
  assert.match(mail.html, /Sobald wichtig ist, wie andere reagieren/, "the step is explained");
  assert.match(mail.html, /Was dahinter steckt/);
  assert.match(mail.html, /Wenn ich die Aufgabe wegschiebe, weil sich der mögliche Ausgang unangenehm anfühlt, dann halte ich an und formuliere zuerst genau eine konkrete Frage\./);
  assert.match(mail.html, /Deine Reibungslandkarte/);
  assert.match(mail.html, /1 Situation hast du übersprungen oder offen gelassen\./);
  assert.ok(mail.html.includes(MAIL_WHY));
  assert.equal((mail.html.match(/<img /g) ?? []).length, 1, "only the logo, no pixel");
  assert.doesNotMatch(mail.html, /\?[^"]*(b3_|focus=|need=)/, "no answers in any link");
  assert.match(mail.text, /Dein nächster Schritt: /);
  const neutral = buildFrictionResultMail({ ...state, focus: "neutral" }, { checkUrl: "x", logoUrl: "y", privacyUrl: "z", imprintUrl: "w", date: "d" });
  assert.match(neutral.html, /Du hast gerade keinen konkreten Engpass gewählt\./);
});

test("server: the mail brake keeps only a keyed check value, the stats get only IDs", () => {
  const server = code(SERVER);
  assert.match(server, /createHmac\("sha256"/);
  assert.match(server, /friction_check_mail_allowed/);
  assert.match(server, /statsRecord\(state\)/);
  assert.doesNotMatch(server, /friction_check_submit[\s\S]{0,80}email/);
});

test("admin: platform admins only, small numbers stay hidden, nothing about single people", () => {
  const page = code("src/app/(product)/admin/friction-check/page.tsx");
  assert.match(page, /await requirePlatformAdmin\(\)/);
  assert.equal(MIN_CELL, 5);
  const stats = parseStats({ responses: 12, stage: { solo: 9, team: 3 }, options: { b1_reibung: 4, b1_klar: 2 }, option_world: { "identity:shared_skip": 1 }, events: { view: 40, start: 20, result: 9, result_neutral: 2 } });
  const stage = stageBars(stats);
  assert.equal(stage.find((b) => b.id === "solo")!.hidden, false);
  assert.equal(stage.find((b) => b.id === "team")!.hidden, true, "3 is shown as 'unter 5'");
  const identity = worldSplits(stats).find((w) => w.world === "identity")!;
  assert.equal(identity.total, 7);
  assert.equal(identity.enough, true);
  assert.equal(funnel(stats).find((b) => b.id === "results")!.count, 11);
  assert.doesNotMatch(page, /\.from\("friction_check_responses"\)/, "the page reads sums only");
  assert.match(code("src/features/admin/AdminOverview.tsx"), /\["\/admin\/friction-check", "frictionCheck"\]/);
});
