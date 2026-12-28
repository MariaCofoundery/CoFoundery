import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { getAdvisorImpulseSectionMeta } from "@/features/reporting/advisorSectionImpulses";
import {
  getPresentationLocale,
  getSpeechRecognitionLocale,
} from "@/i18n/presentationLocale";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");

function readJson(relativePath: string) {
  return JSON.parse(fs.readFileSync(path.resolve(root, relativePath), "utf8")) as Record<
    string,
    unknown
  >;
}

function shape(value: unknown): unknown {
  if (typeof value === "string") return "string";
  if (Array.isArray(value)) return value.map(shape);
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, child]) => [key, shape(child)])
  );
}

function source(relativePath: string) {
  return fs.readFileSync(path.resolve(root, relativePath), "utf8");
}

test("active founder and advisor message groups stay structurally symmetric", () => {
  const deAdvisor = readJson("messages/de/advisor.json");
  const enAdvisor = readJson("messages/en/advisor.json");
  const deAssessment = readJson("messages/de/assessment.json");
  const enAssessment = readJson("messages/en/assessment.json");
  const deDashboard = readJson("messages/de/dashboard.json");
  const enDashboard = readJson("messages/en/dashboard.json");
  const deInvite = readJson("messages/de/invite.json");
  const enInvite = readJson("messages/en/invite.json");
  const deWorkbook = readJson("messages/de/workbook.json");
  const enWorkbook = readJson("messages/en/workbook.json");
  const deFeedback = readJson("messages/de/feedback.json");
  const enFeedback = readJson("messages/en/feedback.json");
  // Die Diktat-Copy liegt jetzt in common: ein Namensraum fuer alle Felder,
  // die diktiert werden koennen.
  const deCommon = readJson("messages/de/common.json");
  const enCommon = readJson("messages/en/common.json");
  const deAuth = readJson("messages/de/auth.json");
  const enAuth = readJson("messages/en/auth.json");

  assert.deepEqual(shape(deAdvisor), shape(enAdvisor));
  assert.deepEqual(shape(deAssessment), shape(enAssessment));
  assert.deepEqual(shape(deDashboard), shape(enDashboard));
  assert.deepEqual(shape(deInvite), shape(enInvite));
  assert.deepEqual(shape(deWorkbook.speech), shape(enWorkbook.speech));
  assert.deepEqual(shape(deFeedback), shape(enFeedback));
  assert.deepEqual(shape(deCommon.dictation), shape(enCommon.dictation));
  assert.deepEqual(shape(deAuth.login), shape(enAuth.login));

  assert.equal(
    (enAdvisor.snapshot as Record<string, unknown>).focus instanceof Object,
    true
  );
  assert.equal(
    ((enAdvisor.report as Record<string, unknown>).preview as Record<string, string>)
      .reviewTogether,
    "Review together"
  );
});

test("presentation locale controls dates and both speech entry points", () => {
  assert.equal(getPresentationLocale("de"), "de-DE");
  assert.equal(getPresentationLocale("en"), "en-US");
  assert.equal(getSpeechRecognitionLocale("de-DE"), "de-DE");
  assert.equal(getSpeechRecognitionLocale("en-GB"), "en-US");

  // Das Feedback-Diktat liegt jetzt im gemeinsamen Hook; die Zusage bleibt
  // dieselbe, sie wird nur an ihrem neuen Ort geprueft. (Der Workbook-Client
  // ist seit 28.12.2026 entfernt.)
  const dictationHook = source("src/features/dictation/useDictation.ts");
  assert.match(dictationHook, /recognition\.lang = getSpeechRecognitionLocale\(locale\)/);
});

test("advisor impulse system copy is locale-aware while stored impulse text stays outside it", () => {
  const de = getAdvisorImpulseSectionMeta("de");
  const en = getAdvisorImpulseSectionMeta("en");
  assert.deepEqual(shape(de), shape(en));
  assert.equal(en.top_tensions.title, "Topics to discuss");
  assert.doesNotMatch(JSON.stringify(en), /Gesamt|Spannungsfelder|Zusammenarbeit|Werte/);
});

test("user-facing error boundaries do not render raw advisor or workbook diagnostics", () => {
  // Seit 28.12.2026 entfernt: Workbook-Client und -Seite, /invite/[sessionId]/done und /me/values.
  const advisorInviteForm = source("src/features/dashboard/AdvisorTeamInviteForm.tsx");
  const advisorInviteAction = source("src/features/dashboard/advisorTeamInviteActions.ts");
  const dashboard = source("src/app/(product)/dashboard/page.tsx");
  const joinClient = source("src/app/join/JoinClient.tsx");
  const joinWelcome = source("src/app/join/welcome/page.tsx");
  const loginPage = source("src/app/(product)/login/page.tsx");

  assert.doesNotMatch(loginPage, /generic", \{ error \}/);
  assert.doesNotMatch(dashboard, /t\("hero\.error", \{ error: params\.error \}\)/);
  assert.doesNotMatch(dashboard, /runsResult\.error\.message\}<\/main>/);
  assert.doesNotMatch(joinClient, /technicalHint", \{ detail: uiState\.technicalError/);
  assert.doesNotMatch(joinWelcome, /technicalHint", \{ detail/);
  assert.doesNotMatch(advisorInviteForm, /\{result\.emailError\}/);
  assert.doesNotMatch(advisorInviteAction, /error: insertError\?\.message/);
});

test("active advisor invite uses locale-aware system copy", () => {
  // Die Pruefungen am Workbook-Client sind mit ihm (28.12.2026) entfallen.
  const form = source("src/features/dashboard/AdvisorTeamInviteForm.tsx");

  assert.match(form, /dashboard\.inviteTeam\.errors\.invalidFounderAEmail/);
  assert.match(form, /dashboard\.inviteTeam\.emailDeliveryFailed/);
});

// "advisor report chrome uses neutral localized labels": AdvisorReportPreview ist seit 28.12.2026 entfernt.
