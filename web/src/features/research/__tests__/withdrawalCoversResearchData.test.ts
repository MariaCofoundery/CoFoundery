import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

/**
 * Der Widerruf muss halten, was der Text verspricht.
 *
 * ---------------------------------------------------------------------------
 * DER SATZ, DER WAHR BLEIBEN MUSS
 * ---------------------------------------------------------------------------
 *
 * „Nach dem Beenden speichern wir keine neuen Forschungsdaten mehr, und die
 * noch dir zuordenbaren löschen wir."
 *
 * Heute stimmt das: `set_my_research_consent` löscht beim Ablehnen die
 * `research_events` der betroffenen Person. Der Satz wird in dem Moment
 * unwahr, in dem eine WEITERE Tabelle Forschungsdaten aufnimmt und die
 * Löschung sie nicht kennt.
 *
 * Und dieser Moment kommt nicht mit einem Knall. Er kommt als eine Zeile, die
 * jemand einem Export hinzufügt.
 *
 * ---------------------------------------------------------------------------
 * WARUM `alignment_answers` HIER AUSDRÜCKLICH STEHT
 * ---------------------------------------------------------------------------
 *
 * Die Antworten auf das Instrument v2 sind KEINE Forschungsdaten - heute. Sie
 * entstehen, damit zwei Gründer miteinander sprechen können, und sie sind an
 * keine Einwilligung gebunden. Wer sie zu Forschungsdaten macht, muss zweierlei
 * tun: sie an die Einwilligung binden und sie in die Löschung aufnehmen.
 *
 * Dieser Test hält den Zustand fest, damit nur eines von beidem nicht passiert.
 */

const MIGRATIONS = "../supabase/migrations";

const schema = readdirSync(MIGRATIONS)
  .filter((name) => name.endsWith(".sql"))
  .sort()
  .map((name) => readFileSync(join(MIGRATIONS, name), "utf8"))
  .join("\n");

/** Die letzte Fassung der Funktion - spätere Migrationen ersetzen frühere. */
function currentWithdrawalFunction(): string {
  // NICHT NUR NACH DEM NAMEN SUCHEN: Die letzte Erwaehnung ist ein
  // `grant execute on function ...`, nicht die Funktion selbst. Die erste
  // Fassung dieses Tests hat genau das erwischt und eine Zeile Rechtevergabe
  // nach einem `delete` durchsucht.
  const marker = "create or replace function public.set_my_research_consent";
  const start = schema.lastIndexOf(marker);
  assert.ok(start > 0, "die Widerrufsfunktion steht in keiner Migration");
  const end = schema.indexOf("$function$", start) > 0
    ? schema.indexOf("$$;", start)
    : schema.indexOf("$$;", start);
  return schema.slice(start, end > start ? end : schema.length);
}

/** Tabellen, die dieser Person zuordenbare Forschungsdaten halten. */
const RESEARCH_TABLES = ["research_events"];

/**
 * Tabellen, die ausdrücklich KEINE Forschungsdaten sind - mit dem Grund.
 * Wer eine davon in die Forschung holt, löscht sie hier und trägt sie oben ein.
 */
const NOT_RESEARCH_DATA = {
  alignment_answers:
    "Antworten auf das Instrument v2. Sie entstehen, damit zwei Gruender " +
    "miteinander sprechen koennen, und haengen an keiner Einwilligung. Ob die " +
    "Fragen verstaendlich sind, wird an Haeufigkeiten ohne Personenbezug " +
    "geprueft - das ist Produktbetrieb und keine Forschung.",
};

test("der Widerruf löscht, was er löschen muss", () => {
  const fn = currentWithdrawalFunction();
  for (const table of RESEARCH_TABLES) {
    assert.match(
      fn,
      new RegExp(`delete from public\\.${table}`),
      `${table} haelt Forschungsdaten, wird beim Widerruf aber nicht geloescht`
    );
  }

  // GEGENPROBE: Die Funktion wurde wirklich gelesen.
  assert.ok(fn.length > 500, `zu wenig gelesen: ${fn.length} Zeichen`);
  assert.match(fn, /p_state = 'declined'/);
});

test("was keine Forschungsdaten sind, steht mit Begründung da", () => {
  // KEIN TEST, DER ETWAS PRÜFT - EINER, DER ETWAS FESTHÄLT.
  for (const [table, reason] of Object.entries(NOT_RESEARCH_DATA)) {
    assert.ok(reason.length > 120, `${table}: Begruendung zu duenn`);
    // Und die Tabelle taucht in der Löschung wirklich nicht auf.
    assert.ok(
      !new RegExp(`delete from public\\.${table}`).test(currentWithdrawalFunction()),
      `${table} wird geloescht - dann ist es Forschungsdatum und gehoert nach oben`
    );
  }
});

test("der Widerrufstext verspricht nicht mehr, als er halten kann", () => {
  // „Was sich nicht rückgängig machen lässt" gehört in den Text, nicht in die
  // Fußnote eines Dokuments, das niemand liest.
  for (const locale of ["de", "en"] as const) {
    const texts = JSON.parse(readFileSync(`messages/${locale}/researchConsent.json`, "utf8"));
    const withdrawal: string = texts.settings.withdrawal;
    assert.ok(withdrawal.length > 200, `${locale}: zu knapp fuer eine ehrliche Auskunft`);
    // Beide Haelften: was geloescht wird UND was bleibt.
    assert.match(withdrawal, locale === "de" ? /löschen wir/ : /we .*delete/);
    assert.match(withdrawal, locale === "de" ? /nicht rückgängig/ : /cannot be undone/);
  }
});

test("der Einwilligungstext beschreibt nur, wozu eingewilligt wird", () => {
  // Maria am 28.09.2026: Der Absatz ueber die Qualitaetspruefung kann raus -
  // "wenn wir eh nicht fragen muessen danach und keine Einwilligung dazu
  // benoetigen, dann ist das ueberfluessig".
  //
  // Richtig, und zwar nicht nur der Kuerze wegen: Ein Einwilligungstext, der
  // auch beschreibt, was OHNE Einwilligung geschieht, laesst offen, worauf
  // sich das Ja bezieht. Die Auskunftspflicht ueber den uebrigen Betrieb
  // bleibt - sie gehoert in die Datenschutzerklaerung, nicht in den Dialog,
  // in dem jemand gerade eine Entscheidung trifft.
  //
  // WAS DER TEXT DAFUER NENNEN MUSS, ist das, was man sich am wenigsten
  // denkt: dass es das Produkt verlassen kann - und genau, was dazugehoert.
  //
  // KORRIGIERT AM 14.10.2026 (Privacy-Audit): Der Text versprach bis dahin
  // „einschliesslich Freitexten“. Diese Einwilligung deckt aber nur
  // `research_events`, und dort erlaubt die Datenbank keinen Freitext
  // (properties nur `choiceValue` aus einer festen Liste, Migration
  // 20260830160000). Freitext gibt es nur in der Workstyle-Forschung mit
  // eigener Einwilligung (workstyle_research_v3, nennt das Feedback selbst).
  // Eine Einwilligung darf nicht mehr beschreiben, als erhoben wird.
  for (const locale of ["de", "en"] as const) {
    const texts = JSON.parse(readFileSync(`messages/${locale}/researchConsent.json`, "utf8"));
    const body: string = texts.notice.body;
    const description: string = texts.settings.description;

    for (const text of [body, description]) {
      assert.doesNotMatch(text, locale === "de" ? /einschließlich Freitexten/ : /including free text/);
      assert.match(text, locale === "de" ? /Freitexte[^.]*nicht dazu/ : /[Ff]ree text[^.]*not included/);
      assert.match(text, locale === "de" ? /Antworten/ : /answers/);
    }
    assert.match(body, locale === "de" ? /Veröffentlichung/ : /publication/);
    assert.match(body, locale === "de" ? /freiwillig/ : /voluntary/);
    // Und nichts ueber Dinge, fuer die gar nicht gefragt wird.
    assert.ok(!/Davon getrennt|Separately from that/.test(body));
    assert.ok(!/keine Einwilligung|do not need your consent/.test(body));
  }
});

test("die Einwilligung wird an einer Stelle verwaltet", () => {
  // „Ich habe die mehrmals gestellt bekommen, das war ein bisschen viel."
  // Der Schalter stand im Dashboard UND im Account - zwei Zeilen über dem Link
  // dorthin.
  const dashboard = readFileSync("src/app/(product)/dashboard/page.tsx", "utf8");
  const account = readFileSync("src/app/(product)/account/page.tsx", "utf8");
  assert.ok(!/<ResearchConsentSettings/.test(dashboard), "nicht mehr im Dashboard");
  assert.match(account, /<ResearchConsentSettings/);

  // Gefragt wird nur, wenn nichts entschieden ist - und seit 08.11.2026 hoechstens einmal je Konto.
  const shell = readFileSync("src/features/navigation/ProductShell.tsx", "utf8");
  assert.match(shell, /const showResearchNotice = hasFounder && researchConsentState === "undecided"/);
  assert.match(shell, /showResearchNotice \? <ResearchConsentNotice/);
});
