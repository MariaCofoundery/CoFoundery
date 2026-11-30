import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = (path: string) => readFileSync(path, "utf8");
/** Ohne Kommentare - sonst findet die Pruefung Begriffe in ihrer Begruendung. */
const codeOnly = (path: string) =>
  source(path)
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

const PAGE = "src/app/me/profile/page.tsx";
/**
 * DIE DATEN LIEGEN SEIT DEM 01.10.2026 NEBEN DER SEITE.
 *
 * `/me/profile` und die beiden Druckfassungen zeigen dasselbe Bild und lesen
 * deshalb dieselbe Funktion. Die Zusagen darueber, WOHER etwas kommt, gelten
 * jetzt dort; die darueber, WAS die Seite zeigt, weiterhin hier.
 */
const MODELL = "src/features/reporting/profileReadModel.ts";
const DRUCK = "src/app/me/profile/print/page.tsx";
const CAPABILITY = "src/features/reporting/FounderProfileCapability.tsx";
const BASE = "src/features/reporting/FounderProfileBase.tsx";

// ---------------------------------------------------------------------------
// Das Founderprofil
// ---------------------------------------------------------------------------
//
// GEWUENSCHT AM 21.09.2026: "Ein Accelerator hat mich jetzt gefragt nach dem
// Einzeltest, und da haette ich gerne, dass man da eben auch so eine
// Einzelauswertung hat fuer eine einzelne Person und nicht nur in
// Kompatibilitaet mit einem anderen Founder."
//
// Architektur in `web/docs/founder-profile-and-advisor-access-brief.md`.

test("das Profil liest die vorhandenen Quellen und legt keine neue an", () => {
  // DIE ENTSCHEIDUNG: keine eigene Profiltabelle. Eine Kopie laeuft genau dann
  // auseinander, wenn jemand eine Angabe zurueckzieht - wer seine
  // Sichtbarkeit aendert, aber in einer zweiten Tabelle steht die Angabe noch,
  // hat nicht widerrufen, sondern nur den einen Ort geaendert, den er kannte.
  const modell = codeOnly(MODELL);
  assert.match(modell, /getPersonCore/);
  assert.match(modell, /getLatestSelfAlignmentReport/);
  assert.match(modell, /getOwnCapabilityEntries/);
  // Kein Schreibzugriff, keine eigene Tabelle, keine Server Action - und zwar
  // weder im Modell noch auf einer der drei Seiten, die es lesen.
  for (const datei of [MODELL, PAGE, DRUCK]) {
    const quelle = codeOnly(datei);
    assert.doesNotMatch(quelle, /\.insert\(|\.update\(|\.upsert\(|"use server"/, datei);
    assert.doesNotMatch(quelle, /founder_profiles|person_profile_snapshots/, datei);
  }
});

test("das Selbstbild wird nicht nachgebaut, sondern dasselbe Bauteil benutzt", () => {
  // Zwei Ansichten derselben Auswertung waeren zwei Orte, an denen ein
  // Dimensionsname stehen kann - und einer davon waere irgendwann der alte.
  assert.match(codeOnly(PAGE), /<SelfReportView report=\{report\}/);
});

test("die Erzaehlungen aus dem Interview stehen nicht im Profil", () => {
  // DIE WICHTIGSTE ZUSAGE DIESER SEITE. Sie ist zum Ausdrucken und
  // Weitergeben gedacht, und Frage 3 des Interviews fragt ausdruecklich nach
  // dem Leben ausserhalb der Erwerbsarbeit - dort stehen dann Pflege,
  // Ehrenamt, Familie. Wer sein Profil weitergibt, gibt Faehigkeiten weiter,
  // nicht diese Geschichten.
  const capability = codeOnly(CAPABILITY);
  assert.doesNotMatch(capability, /\.narrative/);
  assert.doesNotMatch(codeOnly(PAGE), /\.narrative/);
  // Die ANZAHL der Belege ist erlaubt und gewollt: Sie sagt, dass hinter dem
  // Haken ein Ereignis steht, ohne es zu erzaehlen.
  assert.match(capability, /entry\.evidence\.length/);
});

test("es gibt keine Gesamtzahl und keinen Score", () => {
  // Ein unvalidiertes Instrument, das eine Zahl je Person ausgibt, wird als
  // Auswahlkriterium benutzt, sobald es existiert - und dann entscheidet diese
  // Zahl darueber, wer in ein Programm kommt. Den Schaden traegt die Person.
  const all = [codeOnly(PAGE), codeOnly(CAPABILITY), codeOnly(BASE)].join("\n");
  assert.doesNotMatch(all, /score|Score|percent|Prozent|ranking|Rangliste|gesamt|overall/);
});

test("das Profil behauptet nichts Ungebautes", () => {
  // Das Produkt verspricht hier nur, was es hat. Derselbe Grundsatz wie beim
  // Interview, das nicht behauptet, ein Coach zu fragen, solange es keinen
  // gibt.
  //
  // GEÄNDERT AM 22.09.2026: Hier stand zusätzlich, dass das Wort "Direction"
  // auf der Seite gar nicht vorkommen darf - damals, weil es die Perspektive
  // noch nicht gab. Jetzt gibt es sie, und sie steht hier: bestätigte
  // Aussagen, nach Rubriken. Die Zusage ist dieselbe geblieben, nur ist der
  // Ausschluss nicht mehr ihr Inhalt.
  const all = [source(PAGE), source("messages/de/profile.json"), source("messages/en/profile.json")].join("\n");
  assert.doesNotMatch(all, /demnaechst|coming soon|in Vorbereitung/i);
});

test("die vierte Säule zeigt nur Bestätigtes - und keine Geschichten", () => {
  // GEWÜNSCHT AM 22.09.2026: "Das Interview gehört auch auf die
  // Gesamtbild-Seite."
  //
  // Es wird dieselbe Grenze gezogen wie bei den Fähigkeiten: Die Antworten
  // aus dem Gespräch bleiben, wo sie hingehören. Auf ein Profil, das man
  // ausdruckt und weitergibt, gehören die Aussagen - nicht die Geschichten,
  // aus denen sie entstanden sind.
  const page = codeOnly(PAGE);
  assert.match(codeOnly(MODELL), /getDirectionStatements/);
  for (const datei of [MODELL, PAGE, DRUCK]) {
    assert.doesNotMatch(
      codeOnly(datei),
      /getDirectionAnswers|direction_statement_proposals/,
      datei,
    );
  }
  const view = codeOnly("src/features/reporting/FounderProfileDirection.tsx");
  assert.doesNotMatch(view, /quote|evidence|answer/);
  // Und ein fehlender Teil wird benannt, mit dem Weg dorthin (die Karte
  // "Richtung" bekommt den Link von der Seite).
  assert.match(page, /direction: "\/profile\/direction"/);
});

test("ein fehlender Abschnitt wird benannt, aber nicht mitgedruckt", () => {
  // Ein Profil, dem ohne Hinweis ein Drittel fehlt, sieht aus wie ein
  // vollstaendiges Profil einer Person, ueber die es wenig zu sagen gibt.
  // Im weitergegebenen Ausdruck waere der Hinweis dagegen eine Aufforderung
  // an die falsche Person.
  const page = codeOnly(PAGE);
  assert.match(page, /MissingSection/);
  // NACHGEZOGEN AM 24.09.2026: Hier stand der vollstaendige Klassenname
  // samt `mt-6`. Den Abstand setzt seit dem Umbau die Saeule, nicht mehr
  // der Hinweis - der Test fiel damit ueber eine Aenderung, die mit
  // seinem Anliegen nichts zu tun hat. Geprueft wird jetzt genau das
  // Anliegen: Der Hinweis erscheint auf dem Bildschirm und nicht im
  // Ausdruck, und er sieht wie ein Platzhalter aus, nicht wie Inhalt.
  assert.match(page, /className="no-print[^"]*border-dashed/);
  // NACHGEZOGEN AM 30.09.2026: Hier stand `/me/base` - der alte Fragebogen.
  // Neue Konten bekommen ihn nicht mehr angeboten; der Hinweis schickte sie
  // also an eine Stelle, die es fuer sie nicht gibt. Der Weg fuehrt jetzt zum
  // aktuellen Arbeitsprofil, und `/me/base` darf hier nicht mehr stehen.
  // NACHGEZOGEN IN PHASE 10: Der Hinweis fuehrt direkt in den aktuellen Bogen
  // (CURRENT_WORKSTYLE_HREF, "Wie du arbeitest ausfüllen") - nicht mehr ueber
  // /founder-alignment/profil und nie in den frueheren Fragebogen.
  // SEIT 28.11.2026 uebergibt die Seite den Weg an die Karte "Arbeitsweise".
  assert.match(page, /CURRENT_WORKSTYLE_HREF/);
  assert.doesNotMatch(page, /href="\/me\/base"|href="\/founder-alignment\/profil"/);
  assert.match(page, /capability: "\/profile\?step=areas"/);
});

test("die Seite ist die eigene und gibt nichts frei", () => {
  // `/me/*` ist die eigene Ansicht. Wer sie weitergibt, tut es selbst und
  // bewusst, per Ausdruck oder PDF. Ein Freigabeweg fuer Advisors und
  // Acceleratoren ist ein eigenes Vorhaben mit eigener Einwilligung.
  const page = codeOnly(PAGE);
  assert.match(page, /redirect\("\/login\?next=\/me\/profile"\)/);
  assert.match(codeOnly(MODELL), /getOwnCapabilityEntries\(supabase, userId\)/);
  // Kein Fremdzugriff: keine userId aus Parametern, keine Freigabe-RPC.
  // SEIT PHASE 1.1 gibt es GENAU EINEN Parameter: welches EIGENE Vorhaben
  // gezeigt wird. Er waehlt nur unter den eigenen Vorhaben aus, und gelesen
  // wird immer mit der angemeldeten Person.
  assert.doesNotMatch(page, /params\.|searchParams\)\?\.(?!vorhaben)|get_disclosed_capability|advisor/);
  assert.match(page, /const gewaehlt = \(await searchParams\)\?\.vorhaben;/);
  assert.match(page, /visibleVentures\.find\(\(venture\) => venture\.id === wahl\)/);
  assert.match(page, /getVentureSnapshot\(supabase, user\.id, aktuellesVorhaben\.id,/);
  // Der Weg zum Weitergeben fuehrt auf eine eigene Seite - seit dem
  // 01.10.2026 mit einer Wahl davor statt eines einzelnen Knopfes.
  assert.match(page, /<ProfilePdfChoice/);
});

test("die Bereiche stehen in der Reihenfolge des Vokabulars", () => {
  // Sonst in der Folge, in der jemand sie eingetragen hat - und das liest sich
  // wie eine Rangfolge, die niemand gemeint hat.
  assert.match(codeOnly(MODELL), /areaOrder\.get\(a\.area_id\)/);
});

test("die Profilseite fuehrt zum zusammengestellten Profil", () => {
  // Ohne Weg dorthin gibt es die Seite nur fuer den, der die Adresse kennt.
  const profilePage = codeOnly("src/app/(product)/profile/page.tsx");
  assert.match(profilePage, /href="\/me\/profile"/);
  assert.match(profilePage, /viewFounderProfile/);
});

test("beide Sprachen haben alle Saetze", () => {
  const keys = ["eyebrow", "unnamed", "intro", "backToDashboard"];
  for (const locale of ["de", "en"]) {
    const bundle = JSON.parse(source(`messages/${locale}/profile.json`)) as {
      founderProfile: Record<string, Record<string, string> | string>;
    };
    const block = bundle.founderProfile;
    for (const key of keys) {
      assert.ok(block[key], `${locale}: ${key} fehlt`);
    }
    for (const section of ["base", "capability", "missingReport", "missingCapability"]) {
      assert.ok(block[section], `${locale}: ${section} fehlt`);
    }
    const capability = block.capability as Record<string, string>;
    assert.match(capability.evidenceCount, /plural/, `${locale}: die Anzahl beugt nicht`);
    const capabilityBundle = JSON.parse(source(`messages/${locale}/capability.json`)) as Record<string, unknown>;
    assert.ok(capabilityBundle.viewFounderProfile, `${locale}: der Weg dorthin hat kein Label`);
  }
});

test("das Ergebnis sagt, was es ist - und wird mitgedruckt", () => {
  // GEWÜNSCHT AM 23.09.2026: "Mir ist wichtig, dass das valide, reliabel,
  // objektiv ist - bestmöglich wissenschaftlichen Standards entspricht."
  //
  // DIE LÜCKE, DIE DAS SCHLIESST: Die Dokumentation war ehrlich
  // (`self-report-model-validation.md`: "empirisch noch nicht validiert";
  // `capability-model-technical-brief.md`: "Validierung: keine"). Das PRODUKT
  // sagte davon nichts. Wer den Report ausdruckt und weitergibt, übergibt
  // etwas, das aussieht wie ein Testergebnis.
  const note = codeOnly("src/features/reporting/InstrumentNote.tsx");
  // Mitgedruckt - anders als die Hinweise auf fehlende Teile. In der
  // weitergegebenen Fassung ist dieser Satz am wichtigsten.
  assert.doesNotMatch(note, /no-print/);

  for (const page of [PAGE, "src/app/me/report/page.tsx"]) {
    assert.match(codeOnly(page), /<InstrumentNote/, `${page}: die Einordnung fehlt`);
  }

  for (const locale of ["de", "en"]) {
    const copy = (
      JSON.parse(source(`messages/${locale}/report.json`)) as {
        instrumentNote: Record<string, string>;
      }
    ).instrumentNote;
    for (const key of ["title", "selfReport", "notATest", "snapshot", "purpose"]) {
      assert.ok(copy[key], `${locale}: ${key} fehlt`);
    }
    // Die vier Aussagen müssen die vier Dinge auch wirklich sagen.
    assert.match(copy.selfReport!, /von dir|from you/i, `${locale}: Selbstbericht`);
    assert.match(copy.notATest!, /kein validiertes|not a validated/i, `${locale}: kein Test`);
    assert.match(copy.notATest!, /Norm|norm/, `${locale}: kein Normvergleich`);
    assert.match(copy.snapshot!, /Momentaufnahme|snapshot/i, `${locale}: Momentaufnahme`);
    assert.match(copy.purpose!, /Auswahl|selection/i, `${locale}: nicht für Auswahl`);
  }
});

test("die Arbeitsweise steht auch im Gesamtbild - aber ohne den Deutungshinweis", () => {
  // NACHGETRAGEN AM 24.09.2026; SEIT 28.11.2026 zeigt die Profilseite die
  // Staerken als Karte, die weitergegebene Fassung (Druck) bleibt bei der Ansicht.
  assert.match(codeOnly(DRUCK), /<FounderProfileStrengths/);
  assert.match(codeOnly(MODELL), /getPersonStrengths/);

  const view = codeOnly("src/features/reporting/FounderProfileStrengths.tsx");
  // Beide Blicke stehen da - das ist der Ertrag des Perspektivwechsels.
  assert.match(view, /selfFrequency/);
  assert.match(view, /reflectedFrequency/);
  // Der Hinweis auf den Unterschied NICHT: in einer weitergegebenen Fassung
  // läse sich derselbe Satz wie ein Befund über einen Menschen. Auch die
  // Karte auf der Profilseite fuehrt ihn nicht.
  assert.doesNotMatch(view, /strengthGap|others_see_more|others_see_less/);
  assert.doesNotMatch(codeOnly("src/features/profile/ProfileCards.tsx"), /strengthGap|others_see_more|others_see_less/);
});

// ---------------------------------------------------------------------------
// Der Umbau vom 24.09.2026
// ---------------------------------------------------------------------------
//
// GEMELDET: "Ich finde, da muessten viel mehr Sachen zusammengeklappt sein.
// Sachen, die man selbst beantwortet hat, brauchen nicht mehr so ausfuehrlich
// dastehen [...] ansonsten ist es viel zu erschlagend, und es muesste bitte
// noch mal ein bisschen sortiert werden. Auch gerne ein bisschen farbig."
//
// Vorher: dreizehn gleich aussehende weisse Kaesten untereinander.

const SELF_REPORT = "src/features/reporting/SelfReportView.tsx";
const PILLAR = "src/features/reporting/ProfilePillar.tsx";
const COVERAGE_VIEW = "src/features/reporting/CoverageMap.tsx";
const COVERAGE_DATA = "src/features/reporting/founderProfileCoverage.ts";
const REPORT_PAGE = "src/features/reporting/IndividualReportPageContent.tsx";

test("die Seite steht in acht Karten und zwei Abschnitten", () => {
  const page = codeOnly(PAGE);
  const cards = codeOnly("src/features/profile/ProfileCards.tsx");

  // UMGEBAUT AM 28.11.2026: Keine "Teile" und keine nummerierten Abschnitte
  // mehr. Oben acht Karten, darunter nur noch Vorhaben und Details.
  assert.equal([...page.matchAll(/<ProfilePart/g)].length, 0, "Teile sind zurueck");
  assert.doesNotMatch(page, /sections\.(part|teil)/);
  const ids = [...page.matchAll(/id: "([a-z-]+)", title: t\("(?:sections|venture)\.\w+"\)/g)].map(
    (treffer) => treffer[1],
  );
  assert.deepEqual(ids, ["vorhaben", "details"]);
  assert.match(page, /<ProfileCards/);

  // Die Karten: eine je Bereich, je mit eigener Farbe, und keine davon ist
  // eine Bedeutungsfarbe (kein Rot/Gruen als Urteil).
  for (const bereich of ["work", "strengths", "capability", "venture", "direction", "values", "background", "short"]) {
    assert.match(cards, new RegExp(`t\\("${bereich}\\.title"\\)`), `Karte ${bereich} fehlt`);
  }
  const css = source("src/features/profile/profile-cards.css");
  assert.doesNotMatch(css, /(?:^|[^-\w])(?:red|#ef4444|#dc2626)\b/i, "eine Warnfarbe in den Karten");
});

test("kein Abschnitt hat zwei Aufklapper ineinander", () => {
  // Zwei verschachtelte Ebenen haetten dasselbe Problem wie vorher die
  // dreizehn weissen Kaesten: Man sieht nicht, was offen ist, und klappt am
  // Ende alles auf.
  for (const datei of [PAGE, "src/features/profile/ProfileCards.tsx"]) {
    const code = codeOnly(datei);
    let tiefe = 0;
    for (const treffer of code.matchAll(/<ProfileDetails|<\/ProfileDetails>|<details|<\/details>/g)) {
      tiefe += treffer[0].startsWith("</") ? -1 : 1;
      assert.ok(tiefe <= 1, `${datei}: ein Aufklapper steckt in einem anderen`);
    }
    assert.equal(tiefe, 0, `${datei}: ein Aufklapper ist nicht geschlossen`);
  }
});

test("die sechs Abfragen fuer den Stand laufen nebeneinander", () => {
  // GEFRAGT AM 01.10.2026: "prüfen, ob diese Abfragen parallel laufen".
  //
  // Sie tun es - `Promise.all` ueber die Quellen, und der Aufruf selbst
  // haengt im `Promise.all` der Seite. Sechs Rundwege bleiben sechs
  // Rundwege; sie kosten aber nur einen davon an Zeit. Nacheinander waeren
  // es sechs, und genau das soll dieser Test verhindern - nicht die Zahl der
  // Abfragen, sondern ihre Reihenfolge.
  const quelle = codeOnly("src/features/reporting/profileFreshness.ts");
  assert.match(quelle, /await Promise\.all\(\s*QUELLEN\.map\(/);
  assert.ok(
    !/for \(const quelle of QUELLEN\)/.test(quelle),
    "die Quellen werden nacheinander abgefragt",
  );
});

test("der Stand kommt aus allen Quellen - oder gar nicht", () => {
  const page = codeOnly(PAGE);
  // Nicht aus einem Fragebogen: Wer gestern seine Faehigkeiten ueberarbeitet
  // und den Bogen vor einem halben Jahr abgegeben hat, laese sonst
  // "Stand: vor sechs Monaten" ueber einem Bild von gestern.
  assert.match(codeOnly(MODELL), /getProfileFreshness\(supabase, userId\)/);
  assert.match(page, /freshness\s*\?/);

  const quelle = codeOnly("src/features/reporting/profileFreshness.ts");
  for (const tabelle of [
    "person_core",
    "person_capability_entries",
    "person_strengths",
    "direction_statements",
    "person_resources",
    "assessments",
  ]) {
    assert.ok(quelle.includes(`"${tabelle}"`), `${tabelle} zaehlt nicht mit`);
  }
  // Lieber kein Stand als ein falscher.
  assert.match(quelle, /if \(gueltig\.length === 0\) return null/);
});

test("Vorhabensangaben: nur die eigenen, nur im Abschnitt „So willst du gründen“, nie im Druck", () => {
  const page = codeOnly(PAGE);
  // SEIT PHASE 1.1 zeigt die Seite die EIGENE Sicht auf EIN Vorhaben - als
  // kompakte Karten. Gelesen wird nur ueber `ventureSnapshotData`, mit der
  // angemeldeten Person und dem gewaehlten eigenen Vorhaben.
  // SEIT 28.11.2026 zeigt die Karte "So willst du gruenden" die Zahlen; der Abschnitt darunter wiederholt sie nicht.
  assert.match(page, /getVentureSnapshot\(supabase, user\.id/);
  assert.doesNotMatch(page, /<VentureSnapshot/);
  const loader = codeOnly("src/features/reporting/ventureSnapshotData.ts");
  assert.match(loader, /^import "server-only";/m);
  assert.match(loader, /\.eq\("user_id", userId\)/);
  assert.match(loader, /\.eq\("venture_id", ventureId\)/);
  // Das Lesemodell (auch fuer den Druck) und die Druckfassung lesen KEINE
  // Vorhabensantworten: Sie gelten fuer ein Vorhaben und einen Zeitraum.
  for (const datei of [MODELL, DRUCK]) {
    assert.ok(
      !/venture_alignment|getScopeReport\((user\.id|userId), "venture|getVentureSnapshot/.test(codeOnly(datei)),
      `${datei} liest Venture-Antworten`,
    );
  }
  // Und die Seite liest sie nicht an der Snapshot-Schicht vorbei.
  assert.ok(!/venture_alignment|getScopeReport\(user\.id, "venture/.test(page));
});

test("die Farbe sagt, welche Saeule - nicht, wie gut", () => {
  const pillar = codeOnly(PILLAR);

  // Deshalb sitzt sie nur am Rahmen: Augenbraue, Randlinie, Zaehler. Waere
  // eine Saeule bernsteinfarben hinterlegt, liesse sich die Bedeutungsfarbe
  // innen (Bruchstelle, Luecke) nicht mehr davon unterscheiden.
  assert.match(pillar, /rule:|eyebrow:/);
  // Die Plakette ist am 01.10.2026 entfallen: eine Zahl in einem
  // eingefaerbten Kreis ist die Form, in der Einrichtungsassistenten ihre
  // Schritte zeigen.
  assert.ok(!pillar.includes("badge"), "der Zaehler sitzt wieder in einer Plakette");
  for (const semantic of ["amber", "rose", "red", "green-"]) {
    assert.ok(!pillar.includes(semantic), `keine Bedeutungsfarbe als Saeulenfarbe: ${semantic}`);
  }
});

test("die Ausfuehrungen sind eingeklappt, die Zusammenfassung nicht", () => {
  const report = codeOnly(SELF_REPORT);

  // Fuenf Abschnitte gehen zu: Alltag, Bruchstellen, Missverstaendnisse,
  // Hebel, Werte. Das Kernmuster mit der Dimensionskarte bleibt offen - es
  // IST die Zusammenfassung.
  assert.equal([...report.matchAll(/<ReportSection/g)].length, 5);
  assert.match(report, /density === "summary"/);
  assert.match(report, /<DimensionOverview/);
  // Die Dimensionskarte darf nicht mit in einen Aufklapper gerutscht sein.
  const summaryStart = report.indexOf("<DimensionOverview");
  const firstSection = report.indexOf("<ReportSection");
  assert.ok(summaryStart < firstSection, "die Dimensionskarte steht vor dem ersten Aufklapper");

  // DERSELBE INHALT, ZWEI DICHTEN: Es gibt keine zweite, kuerzere Fassung der
  // Texte - zwei Wahrheiten ueber denselben Menschen wuerden auseinanderlaufen.
  assert.ok(!report.includes("summaryText"), "keine eigene Kurzfassung der Texte");
});

test("die Capability Map steht offen, die Zaehlkarte nur noch unter Details", () => {
  const page = codeOnly(PAGE);

  // SEIT 28.11.2026 zeigt die Karte "Was du mitbringst" die Capability Map
  // (ProfileCards). Die Deckungskarte („x von y Bereichen") war eine Zaehlung
  // und steht eingeklappt unter „Details & Methodik".
  assert.match(codeOnly("src/features/profile/ProfileCards.tsx"), /capabilityMap/);
  const coverage = page.indexOf("<CoverageMap");
  assert.ok(coverage > 0, "die Zaehlkarte fehlt");
  assert.ok(page.lastIndexOf("<ProfileDetails", coverage) > 0, "die Zaehlkarte steht nicht eingeklappt");
  assert.ok(coverage > page.search(/\{teil\(\s*"details",/), "die Zaehlkarte steht nicht unter Details & Methodik");

  // Die Rollen nach Faltin bleiben - eingeklappt, als Teamfrage.
  assert.match(page, /<ProfileDetails summary=\{t\("bring\.rolesSummary"\)\}/);
  assert.match(page, /<CoverageRoles/);
  // Die alte Liste ersetzt die Karte; die Druckfassung behaelt sie.
  assert.doesNotMatch(page, /<FounderProfileCapability/);
  assert.match(codeOnly(DRUCK), /<FounderProfileCapability/);
});

test("die Voreinstellung bleibt ausfuehrlich - die Berichtsseite aendert sich nicht", () => {
  // `/me/report` IST der ausfuehrliche Bericht; wer ihn oeffnet, will lesen.
  // Nur im Gesamtbild ist er einer von vier Teilen.
  assert.match(codeOnly(SELF_REPORT), /density = "full"/);
  const reportPage = codeOnly(REPORT_PAGE);
  assert.match(reportPage, /<SelfReportView report=\{report\}\s*\/>/);
  assert.ok(!reportPage.includes("density"), "die Berichtsseite gibt keine Dichte an");
});

test("was gedruckt wird, haengt nicht mehr an einem Aufklapper", () => {
  // ERSETZT AM 01.10.2026. Vorher klappte `OpenDetailsForPrint` beim Drucken
  // alles auf - und damit hing der Inhalt des PDFs daran, was jemand vorher
  // angeklickt hatte. Zwei Menschen mit demselben Profil bekamen zwei
  // verschiedene Dokumente.
  //
  // Die Zusage dahinter ist dieselbe geblieben: In der weitergegebenen
  // Fassung fehlt nicht der Teil, den man weitergeben wollte. Eingeloest wird
  // sie jetzt von einer eigenen Seite, deren Inhalt in der Adresse steht.
  const page = codeOnly(PAGE);
  assert.ok(!page.includes("OpenDetailsForPrint"), "die Seite klappt beim Drucken wieder auf");

  const druck = codeOnly(DRUCK);
  // Kein Aufklapper im Dokument - auch kein geerbter: Der Altbestand kommt
  // mit `density="full"` und damit flach.
  assert.ok(!/<ProfileDetails|<details/.test(druck), "ein Aufklapper im Dokument");
  assert.match(druck, /density="full"/);

  // Und der Modus kommt aus der Adresse.
  assert.match(druck, /parsePrintMode\(params\.mode\)/);
});

test("die Grafik ist eine Deckungskarte und kein Netzdiagramm", () => {
  const view = codeOnly(COVERAGE_VIEW);
  const data = codeOnly(COVERAGE_DATA);

  // DIE WICHTIGSTE ZUSAGE DES UMBAUS. Ein Spinnennetz ueber die Familien
  // braucht je Familie EINE Zahl, also einen Score. Den gibt dieses Modell
  // nicht her - und ein unvalidiertes Instrument, das eine Zahl je Person
  // ausgibt, wird als Auswahlkriterium benutzt, sobald es existiert.
  for (const forbidden of ["radar", "spider", "polar", "score", "percent", "Prozent"]) {
    assert.ok(!view.includes(forbidden), `keine Note im Bild: ${forbidden}`);
    assert.ok(!data.includes(forbidden), `keine Note in der Rechnung: ${forbidden}`);
  }

  // Der Balken ist Schmuck - dieselbe Auskunft steht als Text daneben.
  assert.match(view, /aria-hidden/);
  assert.match(view, /copy\.familyCount|copy\.familyUnspoken/);
  // Und die Karte sagt selbst, worauf sie beruht.
  assert.match(view, /copy\.basis/);
});

// ---------------------------------------------------------------------------
// Die Saeule "Wie du arbeitest" liest den aktuellen Bogen
// ---------------------------------------------------------------------------
//
// UMGESTELLT AM 30.09.2026. Vorher stand hier `getLatestSelfAlignmentReport`
// mit `founder-compatibility-v1`. Dieser Bogen wird neuen Konten seit
// demselben Tag nicht mehr angeboten - fuer sie blieb die Saeule dauerhaft
// leer, und ihr Hinweis verlinkte auf einen Fragebogen, den sie nie sahen.

test("die Arbeitsweise kommt aus dem aktuellen Bogen", () => {
  const page = codeOnly(PAGE);

  // Dieselbe Funktion wie in der Advisor-Ansicht. Eine zweite Auswertung
  // daneben waere ein zweiter Ort, an dem etwas anderes stehen kann.
  assert.match(codeOnly(MODELL), /getScopeReport\(userId, "founder_profile"\)/);
  assert.match(page, /<WorkMap sections=\{workProfile\.sections\}/);
  assert.match(page, /<ReportViewV21/);
});

test("das Arbeitsprofil bekommt keine Punktzahl und keine Deutung", () => {
  // Die Registratur sagt `overallScore: false` und `dimensionScores: false`.
  // Was hier stehen darf, sind die Antworten - und die Karte, die je Antwort
  // einen Punkt setzt, ohne zu rechnen.
  const page = codeOnly(PAGE);
  // KEIN `typ` IM MUSTER: Mit `i` traefe `[A-Z]` jeden Buchstaben, und
  // `type PillarTone` waere ein Treffer. Die Liste nennt deshalb nur Woerter,
  // die wirklich nach Verrechnung klingen.
  assert.ok(
    !/(score|mittelwert|average|punktzahl|percentile|typologie|typology)/i.test(page),
    "auf der Seite steht ein Wort, das nach Verrechnung klingt",
  );

  // Und der Bogen sagt selbst, was er ist. Drei Saetze, solange er `draft`
  // traegt: Selbstauskunft, keine Auswertung, keine Einordnung.
  for (const locale of ["de", "en"]) {
    const block = (
      JSON.parse(source(`messages/${locale}/profile.json`)) as {
        founderProfile: { workProfile: Record<string, string> };
      }
    ).founderProfile.workProfile;
    assert.ok(block.note?.trim(), `${locale}: der Hinweis fehlt`);
    assert.ok(
      /Selbstauskunft|Self-report/.test(block.note),
      `${locale}: der Hinweis sagt nicht, dass es eine Selbstauskunft ist`,
    );
  }
});

test("der alte Bericht steht darunter, datiert und zugeklappt - und wird nicht verrechnet", () => {
  const page = codeOnly(PAGE);

  // Nur bei Menschen, die ihn tatsaechlich haben.
  assert.match(page, /\{report \?\s*\(\s*<ProfileDetails/);
  // Datiert: Ohne Stand liest sich eine alte Auswertung wie eine aktuelle.
  assert.match(page, /legacyReport\.dated/);
  // Und er steht NACH dem neuen Bogen. Wer zuerst die alte Auswertung sieht,
  // haelt sie fuer die Hauptsache.
  // Seit Phase 10 ist der aktuelle Bogen der Workstyle-Bericht v0.4; seit der Durchsicht 30.11.2026 steht er als Karte oben
  // (<ProfileCards>) und auf eigener Seite, nicht mehr eingebettet unter Details.
  const neu = page.indexOf("<ProfileCards");
  const alt = page.indexOf("legacyReport.title");
  assert.ok(neu > 0 && alt > neu, "der Altbestand steht vor dem aktuellen Bogen");

  // KEINE GEMEINSAME DARSTELLUNG. Die WorkMap bekommt ausschliesslich die
  // Abschnitte des neuen Bogens; nichts wird aus `report` hineingereicht.
  assert.doesNotMatch(page, /<WorkMap[^>]*report/);
  assert.doesNotMatch(page, /workProfile[\s\S]{0,80}\breport\.(scores|dimensions)/);
});

test("die kleinen Ableitungen zeigen nur Bestaetigtes und behaupten keine Luecke", () => {
  const page = codeOnly(PAGE);

  // „Wohin du wachsen willst" ist seit Phase 1 kein eigener Abschnitt mehr
  // auf der Seite: Die Capability Map zeigt je Bereich „Hineinwachsen" - und
  // zwar nur, wo es jemand so angegeben hat. In der Druckfassung entfaellt der
  // Block weiterhin ganz, wenn nichts da ist.
  assert.doesNotMatch(page, /growingInto\.intro|entwicklung:/);
  assert.match(codeOnly(DRUCK), /growingInto\.length > 0 \?/);

  // Von den Befunden der Auswertung steht genau einer eigens auf der Seite:
  // "kann es, will es abgeben". Die anderen zeigt die Karte je Bereich.
  assert.match(codeOnly(MODELL), /finding\.key === "canButHandsOver"/);
  assert.ok(!/<CapabilityReadoutSection/.test(page), "die gedeutete Auswertung steht wieder da");

  // Ressourcen: nur `confirmed`. Ein offener Vorschlag ist eine
  // Modellbehauptung und darf nicht wie eine Aussage der Person aussehen -
  // und das gilt fuer die Seite wie fuer die beiden Druckfassungen, weil sie
  // dieselbe Liste bekommen.
  assert.match(codeOnly(MODELL), /resource\.status === "confirmed"/);
  for (const datei of [MODELL, PAGE, DRUCK]) {
    assert.ok(!/"pending"/.test(codeOnly(datei)), `${datei} kennt offene Vorschlaege`);
  }
});
