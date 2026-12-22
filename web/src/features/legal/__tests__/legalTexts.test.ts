import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseLegal, parseLegalInline } from "@/features/legal/legalMarkup";
import { LEGAL_RESULT_KEYS, LEGAL_TEXT_KEYS, parseAdminLegalTexts, parsePublicLegalText } from "@/features/legal/legalModel";

const source = (path: string) => readFileSync(path, "utf8");
const MIGRATION = source("../supabase/migrations/20270704120000_legal_texts.sql");
const PRIVACY_MIGRATION = source("../supabase/migrations/20270705120000_legal_texts_privacy.sql");

test("Auszeichnung: Ueberschriften, nummerierte Listen mit Startzahl, Zeilen im Absatz, sichere Links", () => {
  const blocks = parseLegal("# Teil A\n\n## § 1 Wer\n\n1. eins\n2. zwei\n\n3. drei\n\n- a\n- b\n\n**Maria Schulz**\nAm Juliusturm 89");
  assert.deepEqual(blocks.map((block) => block.kind), ["heading", "heading", "numbered", "numbered", "bullets", "paragraph"]);
  assert.equal(blocks[0].kind === "heading" && blocks[0].level, 2);
  assert.equal(blocks[3].kind === "numbered" && blocks[3].start, 3);
  const address = blocks[5].kind === "paragraph" ? blocks[5].inline.map((part) => part.kind) : [];
  assert.deepEqual(address, ["strong", "break", "text"]);
  assert.deepEqual(parseLegalInline("[Kodex](/kodex)"), [{ kind: "link", text: "Kodex", href: "/kodex" }]);
  assert.deepEqual(parseLegalInline("[x](javascript:alert(1))").map((part) => part.kind), ["text"]);
  assert.deepEqual(parseLegalInline("[x](//boese.example)").map((part) => part.kind), ["text"]);
  assert.deepEqual(parseLegalInline("<script>alert(1)</script>"), [{ kind: "text", text: "<script>alert(1)</script>" }]);
});

test("Lesen: Fassung oder Entwurf, Unbekanntes faellt weg", () => {
  assert.deepEqual(parsePublicLegalText({ state: "published", version_no: 2, published_at: "2026-12-22T10:00:00Z", body: "Text" }), {
    state: "published", versionNo: 2, publishedAt: "2026-12-22T10:00:00Z", body: "Text",
  });
  assert.equal(parsePublicLegalText({ state: "draft", body: "  " }), null);
  assert.equal(parsePublicLegalText(null), null);
  const admin = parseAdminLegalTexts({ terms: { draft: { body: "Entwurf", updated_at: "x" }, published: null, history: [] }, imprint: { published: { version_no: 1, published_at: "y", body: "I" }, history: [{ version_no: 1, published_at: "y", change_note: null }] } });
  assert.equal(admin.terms.draft?.body, "Entwurf");
  assert.equal(admin.imprint.published?.versionNo, 1);
  assert.deepEqual(LEGAL_TEXT_KEYS, ["terms", "imprint", "privacy"]);
  assert.equal(parseAdminLegalTexts({}).privacy.published, null);
});

test("Datenbank: Entwurf oeffentlich nur ohne Fassung, Fassungen eingefroren, Startfassungen aus Entwurf und Impressum", () => {
  assert.match(MIGRATION, /not exists \(select 1 from published\)/);
  assert.match(MIGRATION, /grant execute on function public\.get_legal_text\(text\) to anon, authenticated;/);
  assert.match(MIGRATION, /legal_text_published_frozen/);
  assert.match(MIGRATION, /values \('terms', 'draft', \$legal\$# Teil A: Nutzungsbedingungen/);
  assert.match(MIGRATION, /Made2Found ist nicht Vertragspartei\./);
  const imprintPage = source("src/app/impressum/page.tsx");
  // Der Text in der Startfassung ist derselbe wie der Rueckfall auf der Seite.
  for (const line of ["Am Juliusturm 89, 13597 Berlin", "Telefon: +49176 76 467099", "§ 27a Umsatzsteuergesetz: DE340583737"]) {
    assert.ok(MIGRATION.includes(line) && imprintPage.includes(line), line);
  }
});

test("Seiten: Entwurf mit Hinweis und noindex, Impressum mit Rueckfall, Admin nur fuer Admins, keine Zustimmung", () => {
  const terms = source("src/app/nutzungsbedingungen/page.tsx");
  assert.match(terms, /getPublicLegalText\("terms"\)/);
  assert.match(terms, /text\?\.state === "published" \? undefined : \{ index: false, follow: false \}/);
  assert.match(terms, /t\("draftNotice"\)/);
  // Zustimmen nur unter einer geltenden Fassung und nur angemeldet (20270706120000) - nie beim Entwurf.
  assert.doesNotMatch(terms, /<form/);
  assert.match(terms, /text\.state === "published" && auth\.user \? await getMyTermsStatus/);
  const imprint = source("src/app/impressum/page.tsx");
  assert.match(imprint, /text\?\.state === "published" \?/);
  const admin = source("src/app/(product)/admin/rechtstexte/page.tsx");
  assert.match(admin, /await requirePlatformAdmin\(\)/);
  assert.match(admin, /name="confirm" value="yes" required/);
  const actions = source("src/features/legal/legalActions.ts");
  assert.equal((actions.match(/await requirePlatformAdmin\(\);/g) ?? []).length, 3);
  assert.match(actions, /formData\.get\("confirm"\) !== "yes"/);
  for (const locale of ["de", "en"]) {
    const messages = JSON.parse(source(`messages/${locale}/admin.json`));
    for (const key of LEGAL_RESULT_KEYS) assert.ok(messages.legalTexts.results[key], `${locale}: ${key}`);
    assert.ok(messages.overview.areas.legalTexts);
    assert.ok(JSON.parse(source(`messages/${locale}/common.json`)).legalTexts.draftNotice);
  }
  assert.match(source("src/features/admin/AdminOverview.tsx"), /\["\/admin\/rechtstexte", "legalTexts"\]/);
  // Nicht verlinkt, solange es ein Entwurf ist.
  for (const page of ["src/app/(marketing)/page.tsx", "src/features/blog/BlogFooter.tsx"]) assert.doesNotMatch(source(page), /\/nutzungsbedingungen/);
});

test("Notizen: nur mit noteLabel sichtbar, ohne trennen sie keinen Absatz", () => {
  const body = "Satz eins\n%% intern\n%%\nSatz zwei\n\n%% Notiz A\n\n%% Notiz B\n%%kein Hinweis";
  const hidden = parseLegal(body);
  assert.deepEqual(hidden.map((block) => block.kind), ["paragraph", "paragraph"]);
  assert.deepEqual(hidden[0].kind === "paragraph" && hidden[0].inline.map((part) => part.kind), ["text", "break", "text"]);
  const shown = parseLegal(body, { notes: true });
  assert.deepEqual(shown.map((block) => block.kind), ["paragraph", "note", "paragraph", "note", "note", "paragraph"]);
  assert.deepEqual(shown[1].kind === "note" && shown[1].lines, ["intern", ""]);
  const component = source("src/features/legal/LegalTextBody.tsx");
  assert.match(component, /parseLegal\(body, \{ notes: Boolean\(noteLabel\) \}\)/);
  // Oeffentliche Seiten geben nie ein noteLabel mit, nur die Admin-Vorschau.
  for (const page of ["src/app/datenschutz/page.tsx", "src/app/impressum/page.tsx", "src/app/nutzungsbedingungen/page.tsx"]) {
    assert.doesNotMatch(source(page), /noteLabel/, page);
  }
  assert.match(source("src/app/(product)/admin/rechtstexte/page.tsx"), /<LegalTextBody body=\{item\.draft\.body\} noteLabel=\{t\("noteLabel"\)\} \/>/);
});

test("Datenschutz: Datenbank liefert keine Notizen aus, Fassung 1 = bisheriger Text der Seite", () => {
  assert.match(PRIVACY_MIGRATION, /'body', public\.legal_text_public_body\(p\.body\)/);
  assert.match(PRIVACY_MIGRATION, /'body', public\.legal_text_public_body\(d\.body\)/);
  assert.match(PRIVACY_MIGRATION, /from \(values \('terms'\), \('imprint'\), \('privacy'\)\) k\(key\)/);
  assert.match(PRIVACY_MIGRATION, /p_key not in \('terms', 'imprint', 'privacy'\)/);
  const seed = /\$privacy\$([\s\S]*)\$privacy\$/.exec(PRIVACY_MIGRATION)?.[1] ?? "";
  assert.ok(seed.includes("Quelle: [https://www.e-recht24.de](https://www.e-recht24.de)"), "eRecht24-Quelle");
  const page = source("src/app/datenschutz/page.tsx");
  assert.equal((seed.match(/^%% LEGAL REVIEW REQUIRED/gm) ?? []).length, (page.match(/\{\/\*\s*LEGAL REVIEW REQUIRED/g) ?? []).length, "jeder Pruefhinweis als Notiz");
  // Jeder sichtbare Satz der Startfassung steht so auch im Rueckfall-Text der Seite (und umgekehrt jeder Abschnitt).
  const flat = (text: string) => text.replace(/\{" "\}/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/ ([.,;:])/g, "$1");
  const pageText = flat(page.replace(/<List\s+items=\{\[([\s\S]*?)\]\}\s*\/>/g, (_, items: string) => items.replace(/"\s*,\s*"/g, " ")));
  // Abschnittstitel ("## A1 · ...") stehen in der Seite als Attribut, die prueft die Schleife danach.
  const lines = seed.split("\n").filter((line) => line.trim() && !line.startsWith("%%") && !line.startsWith("## "));
  assert.ok(lines.length > 300, "ganzer Text");
  for (const line of lines) {
    const visible = line
      .replace(/^#{1,3} /, "")
      .replace(/^- /, "")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/\*\*/g, "");
    assert.ok(pageText.includes(flat(visible).trim()), visible.slice(0, 80));
  }
  for (const [, number, title] of page.matchAll(/<BulletSection number="([^"]+)" title="([^"]+)">/g)) {
    assert.ok(seed.includes(`\n## ${number} · ${title}\n`), `${number} ${title}`);
  }
  assert.match(page, /getPublicLegalText\("privacy"\)/);
  assert.match(page, /fromAdmin \? \(/);
});
