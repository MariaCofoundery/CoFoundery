import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isVisibleExpert, type ExpertProfileView } from "@/features/experts/profileData";

const source = (path: string) => readFileSync(path, "utf8");
const json = (path: string) => JSON.parse(source(path));

// Zwei Tueren, ein Mensch (25.12.2026 mit Maria): Connect = Netzwerk auf Augenhoehe, kostenlos; Fachleute = Menschen, mit
// denen Maria gesprochen hat. Die Seiten erklaeren den Unterschied und zeigen aufeinander.

const view = (hiddenReasons: ExpertProfileView["hiddenReasons"]): ExpertProfileView => ({
  userId: "u", name: "N", tier: 3, topics: [], helpsWith: "", languages: [], officeHours: null, paused: false, preview: false, hiddenReasons, packages: [],
  platformTeam: false, headline: null, intro: null, about: null, education: null, training: null, experience: null, approach: null, quote: null,
});

test("das Abzeichen folgt derselben Regel wie das Anfragen: sichtbar nur ohne Gruende ausser dem Tor", () => {
  assert.equal(isVisibleExpert(null), false);
  assert.equal(isVisibleExpert(view([])), true);
  assert.equal(isVisibleExpert(view(["gate"])), true, "Admins im Probelauf");
  assert.equal(isVisibleExpert(view(["pledge"])), false);
  assert.equal(isVisibleExpert(view(["gate", "restricted"])), false);
});

test("das Connect-Profil zeigt das Abzeichen nur, wenn get_expert_profile die Person fuer die betrachtende Person herausgibt", () => {
  const page = source("src/app/(product)/connect/people/[userId]/page.tsx");
  assert.match(page, /getExpertProfileView\(client, userId\)\.catch\(\(\) => null\)/);
  assert.match(page, /const expert = isVisibleExpert\(expertView\) \? expertView : null;/);
  assert.match(page, /\{expert \? \([\s\S]*href=\{`\/fachleute\/\$\{person\.user_id\}`\}/);
});

test("das Fachleute-Profil zeigt ins Netzwerk nur bei einem aktiven, sichtbaren Netzwerkprofil", () => {
  const page = source("src/app/(product)/fachleute/[userId]/page.tsx");
  assert.match(page, /getConnectPerson\(client, userId\)\.catch\(\(\) => null\)/);
  assert.match(page, /\{networkProfile \? \([\s\S]*href=\{`\/connect\/people\/\$\{userId\}`\}/);
});

test("Connect zeigt auf die Fachleute nur bei offener Tuer, die Unterstuetzung erklaert beide Tueren", () => {
  const connect = source("src/app/(product)/connect/page.tsx");
  assert.match(connect, /const expertsOpen = await getExpertsDoorOpen\(client\)\.catch\(\(\) => false\);/);
  assert.match(connect, /\{expertsOpen && !bridgeHasExperts \? \([\s\S]*href="\/unterstuetzung"/);
  const support = source("src/app/(product)/unterstuetzung/page.tsx");
  assert.match(support, /t\("twoDoors"\)[\s\S]*href="\/connect"/);
  assert.match(support, /href="\/connect\/listings\/new\?direction=seeking&category=expertise"/);
});

test("die Texte trennen geprueft und selbst erklaert: keine Connect-Rolle heisst mehr Expert:in", () => {
  for (const locale of ["de", "en"]) {
    const connect = json(`messages/${locale}/connect.json`);
    assert.match(connect.roles.expert, /ehrenamtlich|volunteer/);
    assert.match(connect.roles.advisor_mentor, /ehrenamtlich|volunteer/);
    assert.doesNotMatch(JSON.stringify(connect.roles), /Expert:in|"Expert"/);
    assert.match(connect.subtitle, /Augenhöhe|equal footing/);
    for (const key of ["badge", "badgeText", "badgeCta", "strip", "stripCta"]) assert.ok(connect.experts[key], `${locale}.experts.${key}`);
    const support = json(`messages/${locale}/advisor.json`).support;
    assert.ok(support.twoDoors && support.twoDoorsCta, locale);
    assert.doesNotMatch(`${support.twoDoors} ${connect.experts.strip} ${connect.experts.badgeText}`, /Score|Rang|beste|top/i);
  }
});
