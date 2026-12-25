import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CONNECT_TOPICS } from "@/features/connect/connectFilterCatalog";
import { expertProfileDraft, fitText } from "@/features/experts/profileDraft";
import { CONNECT_TO_EXPERT_TOPIC, expertTopicForSearch } from "@/features/experts/topicBridge";
import { EXPERT_TOPICS } from "@/features/experts/topics";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const connectPage = read("../../../app/(product)/connect/page.tsx");
const listingPage = read("../../../app/(product)/connect/listings/new/page.tsx");
const editor = read("../../../app/(product)/advisor/anbieten/profil/page.tsx");
const shortProfile = read("../../../app/(product)/profile/kurzprofil/page.tsx");
const elsewhere = read("../ExpertProfileElsewhere.tsx");

test("jedes Connect-Thema ist eingeordnet, nur in bekannte Fachleute-Felder", () => {
  const labels = CONNECT_TOPICS.map((entry) => entry.label).sort();
  assert.deepEqual(Object.keys(CONNECT_TO_EXPERT_TOPIC).sort(), labels);
  for (const value of Object.values(CONNECT_TO_EXPERT_TOPIC)) {
    if (value !== null) assert.ok((EXPERT_TOPICS as readonly string[]).includes(value), value);
  }
  // Jedes Fachleute-Feld ist von Connect aus erreichbar.
  for (const topic of EXPERT_TOPICS) assert.ok(Object.values(CONNECT_TO_EXPERT_TOPIC).includes(topic), topic);
});

test("Suchtexte finden das passende Feld, Branchen und Kurzes nicht", () => {
  assert.equal(expertTopicForSearch("Recht & Verträge"), "legal");
  assert.equal(expertTopicForSearch("Finanzierung & Investoren"), "finance");
  assert.equal(expertTopicForSearch("Handwerk"), null);
  assert.equal(expertTopicForSearch("Datenschutzbeauftragte gesucht"), "legal");
  assert.equal(expertTopicForSearch("B2B-Vertrieb"), "sales");
  assert.equal(expertTopicForSearch("Hilfe bei KI im Vertrieb"), "sales");
  assert.equal(expertTopicForSearch("Business Angel"), "finance");
  assert.equal(expertTopicForSearch("ki"), null);
  assert.equal(expertTopicForSearch(""), null);
  assert.equal(expertTopicForSearch(undefined), null);
});

test("Connect zeigt den Weg zu den Fachleuten nur bei offener Tuer und echten Treffern", () => {
  assert.match(connectPage, /const bridgeTopic = expertsOpen \?/);
  assert.match(connectPage, /entry\.topics\.includes\(bridgeTopic\) && entry\.userId !== user\.id/);
  assert.match(connectPage, /data-connect-topic-bridge/);
  // Nie zwei Fachleute-Hinweise uebereinander.
  assert.match(connectPage, /expertsOpen && !bridgeHasExperts \? \(\s*<section aria-label=\{t\("experts\.stripCta"\)\}/);
  assert.match(connectPage, /href=\{`\/unterstuetzung\?thema=\$\{bridgeTopic\}`\}/);
  assert.match(listingPage, /category === "expertise" && \(await getExpertsDoorOpen\(client\)/);
  assert.match(listingPage, /data-connect-listing-experts-hint/);
});

test("fitText kuerzt am Satzende oder Wort, nie mitten im Wort", () => {
  assert.equal(fitText("  kurz  und   gut ", 20), "kurz und gut");
  assert.equal(fitText("Erster Satz ist lang genug. Zweiter Satz passt nicht mehr.", 40), "Erster Satz ist lang genug.");
  const cut = fitText("eins zwei drei vier fuenf sechs sieben", 16);
  assert.equal(cut, "eins zwei drei…");
  assert.equal(fitText(null, 10), "");
});

test("Entwurf nimmt nur eigene Texte und gueltige Themen, sagt woher", () => {
  const draft = expertProfileDraft({
    core: { headline: "Produkt, zehn Jahre", bio: "Ich baue Produkte." },
    admission: { topics: ["product", "erfunden", "team"], experience: "Zehn Jahre Produkt in zwei Startups.", how_i_work: "Erst zuhören, dann ein Plan." },
  });
  assert.deepEqual(draft.topics, ["product", "team"]);
  assert.deepEqual(draft.from, ["profile", "admission"]);
  assert.equal(draft.experience, "Zehn Jahre Produkt in zwei Startups.");
  assert.deepEqual(expertProfileDraft({ core: null, admission: null }).from, []);
  assert.deepEqual(expertProfileDraft({ core: { headline: "x" }, admission: null }).from, ["profile"]);
});

test("Editor fuellt nur vor, solange es noch kein Fachleute-Profil gibt, und sagt es", () => {
  assert.match(editor, /const admission = profile\s*\? null/);
  assert.match(editor, /const draft = profile \? null : expertProfileDraft/);
  assert.match(editor, /data-expert-profile-prefilled/);
  // Ein gespeichertes Feld gewinnt immer.
  assert.match(editor, /defaultValue=\{profile\?\.headline \?\? prefilled\?\.headline \?\? ""\}/);
  // Nur der eigene Steckbrief, und nur der angenommene.
  assert.match(editor, /\.eq\("user_id", user\.id\)\s*\.in\("status", \["admitted", "direct_expert"\]\)/);
  // Keine Admin-Notiz, keine Absage-Begruendung.
  assert.doesNotMatch(editor, /admin_note|decline_reason/);
});

test("Hinweis auf das Fachleute-Profil: nur fuer Fachleute, ohne etwas zu uebernehmen", () => {
  assert.match(elsewhere, /mine\.tier < 2\) return null/);
  assert.doesNotMatch(elsewhere, /\.rpc\(|\.update\(|\.insert\(/);
  assert.match(shortProfile, /<ExpertProfileElsewhere client=\{client\} place="shortProfile" \/>/);
  assert.match(listingPage, /direction === "offering" && category === "expertise" \? <ExpertProfileElsewhere/);
});
