/**
 * Welche Fassung des Fragebogens gemeint ist.
 *
 * SCHRITT 0 DER NEUFASSUNG (siehe `docs/instrument-v2-architektur.md`). Bis
 * zur Migration 20261053120000 wusste keine Antwort, zu welchem Instrument
 * sie gehört - weder `assessments` noch `questions` noch `choices` trugen eine
 * Version. Ein Wechsel wäre damit keine neue Fassung gewesen, sondern eine
 * stille Umdeutung aller bisherigen Antworten.
 *
 * ---------------------------------------------------------------------------
 * WARUM DIESE DATEI SO KLEIN IST UND TROTZDEM WICHTIG
 * ---------------------------------------------------------------------------
 *
 * Es gibt 26 Stellen im Code, die "den neuesten abgegebenen Fragebogen" einer
 * Person lesen. Der eindeutige Index "einer je Person und Modul" wurde am
 * 21.02.2026 entfernt - mehrere sind also längst möglich. Sobald es eine
 * zweite Fassung gibt, läse jede dieser Stellen stillschweigend die neue,
 * auch wenn die Person ausdrücklich bei der alten bleiben wollte.
 *
 * Deshalb nennt ab jetzt jede dieser Stellen die Fassung, die sie meint. Diese
 * Datei ist der eine Ort, an dem steht, welche das gerade ist - und nicht
 * fünfundzwanzig Zeichenketten quer durch den Code.
 */

/**
 * Die Fassungen, die es gibt.
 *
 * Die Liste steht hier UND in der Tabelle `instruments`. Das ist eine
 * bewusste Doppelung: Der Code braucht sie zur Übersetzungszeit, die
 * Datenbank braucht sie für den Fremdschlüssel. Ein Test hält beide
 * zusammen - die Kennungen entstehen in Migrationen, nicht zur Laufzeit.
 */
export const INSTRUMENT_IDS = [
  "founder-compatibility-v1",
  /**
   * Seit 27.09.2026 vorhanden, seit 28.09.2026 `archived`. Nie ausgefuellt.
   *
   * Archiviert und nicht geloescht: Die Regel "eine Fassung, die es gab,
   * verschwindet nicht" ist nichts wert, wenn sie beim ersten bequemen Fall
   * gebrochen wird. Ausserdem steht die Kennung in alignment_answers als
   * Fremdschluessel - sie zu loeschen hiesse, Antworten heimatlos zu machen.
   */
  "founder-alignment-v2",
  /**
   * Seit 28.09.2026, Status `draft`: referenzierbar, kann Antworten tragen,
   * wird aber niemandem vorgelegt.
   *
   * Warum eine eigene Kennung und kein korrigiertes v2: Die fachliche
   * Durchsicht hat vier Items gestrichen, eines geteilt und fuenf so
   * veraendert, dass sie etwas anderes messen. Dieselbe Kennung mit neuer
   * Bedeutung weiterzufuehren wuerde jede spaetere Auswertung beschaedigen,
   * die Antworten aus zwei Zeitraeumen nebeneinanderlegt.
   */
  "founder-alignment-v2-1",
  /**
   * Seit 29.09.2026, Status `draft`.
   *
   * Warum schon wieder eine neue Kennung: Die Master-Arbeitsfassung v0.2
   * vergibt andere IDs als v2.1 - und in zwei Faellen dieselbe ID fuer eine
   * andere Frage (U04, K02). Eine gespeicherte Antwort merkt sich die Kennung;
   * dieselbe mit neuer Bedeutung weiterzufuehren wuerde alte Antworten
   * lautlos umdeuten.
   */
  /**
   * Seit 29.09.2026 zwei Fassungen statt einer, mit eigenen Kennungen.
   *
   * Die Master-Arbeitsfassung nennt vier Baender mit VERSCHIEDENER
   * Gueltigkeit: Das Arbeitsprofil ist portabel, die Venture-Angaben gelten
   * fuer ein Vorhaben und einen Zeitraum. Ein Fragebogen kann nicht beides
   * sein.
   *
   * Und sie koennen getrennt wachsen. Bisher hiess jede Aenderung an einem
   * Teil eine neue Gesamtfassung - v2, v2.1, v2.2 in drei Tagen, obwohl sich
   * jedes Mal nur ein Teil geaendert hat.
   */
  "founder-profile-v1",
  "venture-alignment-v1",
  /**
   * Arbeitsweise v1-v4: seit 28.12.2026 archiviert, ihre Antworten geloescht (es gab nur Testdaten).
   * Die Kennungen bleiben, weil eine Kennung nie eine neue Bedeutung bekommt und die Item-Zeilen in
   * workstyle_item_versions auf sie verweisen. Nichts im Code fragt sie noch ab.
   */
  "founder-workstyle-pretest-8-5a-v1",
  "founder-workstyle-pretest-8-5a-v2",
  "founder-workstyle-pretest-8-5a-v3",
  "founder-workstyle-pretest-8-5a-v4",
  /** Seit 13.11.2026: dieselben 29 Fragen als Zweierwahl-Fassung (20 A/B, 5 Einfluss, 4 Unruhe), ohne Forschungsteil. */
  "founder-workstyle-pretest-8-5a-v5",
  /**
   * Seit 19.10.2026, Status `draft`: „Werte & Zielkonflikte", das erste echte
   * Vertiefungsmodul (Module Architecture v1.0, Phase D). Vier Situationen
   * (W03-W06), eigener Lebenszyklus, eigene Abgabe.
   *
   * Warum eine eigene Kennung und kein Teil von `venture-alignment-v1`: Eine
   * abgegebene Fassung ist unveraenderlich - eine freiwillige Vertiefung
   * koennte darin nie nachtraeglich beantwortet werden. Die vier Situationen
   * stehen in `venture-alignment-v1` weiter als historische Antworten; sie
   * werden nicht umgeschrieben und nicht stillschweigend uebernommen.
   */
  "venture-tradeoffs-v1",
  /**
   * Venture Alignment v2 - BETA 1. Ein echtes Assessment (Scope person_in_venture, Core), live erprobbar.
   * Bewusst NICHT die endgueltige `venture-alignment-v2`: Die Beta darf echte Daten speichern, ohne
   * die spaetere finale ID zu verbrauchen. Nur mit sich selbst vergleichbar. `venture-alignment-v1`
   * bleibt unveraendert lesbar (Legacy).
   */
  "venture-alignment-v2-beta1",
  /**
   * Seit 07.12.2026: Venture Alignment v2 - BETA 2, die aktuelle Fassung der Vorhaben-Fragen. Neu: Ausgangslage (seit wann dabei,
   * berufliche Haupttätigkeit), Stunden als feste Stufen, Haupttätigkeit nach Lage, Erwartungen an die anderen. Alle übrigen Fragen
   * wörtlich aus Beta 1 und per Klick übernehmbar. Nur mit sich selbst vergleichbar; Beta 1 bleibt für die eigene Person lesbar.
   */
  "venture-alignment-v2-beta2",
  /**
   * Seit 02.12.2026: „Emotionale Kompetenzen“, der fünfte Ich-Teil (Fassung 2 vom 01.12.2026, vor der Bewertung durch
   * Fachleute). 51 Fragen, davon 23 Szenarien mit „am ehesten“ und „am wenigsten“. Eigene Tabellen (`ec_*`), nicht
   * `assessments`: privat, keine Freigabe, kein FIND, keine Advisor und Programme. Block 8 nur mit eigener Einwilligung.
   */
  "founder-emotional-competence-v1",
] as const;
export type InstrumentId = (typeof INSTRUMENT_IDS)[number];

/**
 * Was neuen Menschen vorgelegt wird.
 *
 * EINE KONSTANTE UND KEINE ABFRAGE. Der Status steht zwar auch in der
 * Datenbank (`instruments.status`), aber welche Fassung die Anwendung
 * ausliefert, ist eine Eigenschaft dieses Codes: Die Fragen, die Auswertung
 * und die Texte liegen hier. Eine Datenbankzeile, die auf eine Fassung zeigt,
 * deren Code es nicht gibt, wäre ein Versprechen ohne Deckung.
 */
export const CURRENT_INSTRUMENT_ID: InstrumentId = "founder-compatibility-v1";

/**
 * Die Neufassung - noch im Bau.
 *
 * ABSICHTLICH NICHT `CURRENT_INSTRUMENT_ID`. Solange das hier zwei
 * verschiedene Konstanten sind, kann nichts versehentlich v2 ausliefern: Wer
 * v2 meint, muss es hinschreiben.
 */
export const ALIGNMENT_V2_INSTRUMENT_ID: InstrumentId = "founder-alignment-v2";

/**
 * Die Fassung, an der gearbeitet wird.
 *
 * Auch sie ist absichtlich nicht `CURRENT_INSTRUMENT_ID`. Und sie ist eine
 * eigene Konstante neben v2, damit beim Umstellen auffaellt, welche Fassung
 * eine Stelle wirklich meint - ein umbenannter Wert haette alle bisherigen
 * v2-Verweise stillschweigend auf v2.1 umgebogen.
 */
export const ALIGNMENT_V21_INSTRUMENT_ID: InstrumentId = "founder-alignment-v2-1";

/**
 * Die beiden Fassungen, an denen jetzt gebaut wird.
 *
 * Wieder eigene Konstanten neben den anderen: Ein umbenannter Wert haette alle
 * bisherigen Verweise stillschweigend umgebogen - und genau das ist der
 * Fehler, gegen den neue Fassungen ueberhaupt entstehen.
 */
export const FOUNDER_PROFILE_INSTRUMENT_ID: InstrumentId = "founder-profile-v1";
export const VENTURE_ALIGNMENT_INSTRUMENT_ID: InstrumentId = "venture-alignment-v1";
/** Werte & Zielkonflikte - eine Vertiefung des Vorhabens, nicht Teil von `venture-alignment-v1`. */
export const VENTURE_TRADEOFFS_INSTRUMENT_ID: InstrumentId = "venture-tradeoffs-v1";

/** Venture Alignment v2 (Beta 1) - bis 07.12.2026 die Fassung der Vorhaben-Fragen; seitdem nur noch Quelle der Übernahme und eigene Historie. */
export const VENTURE_ALIGNMENT_BETA1_INSTRUMENT_ID: InstrumentId = "venture-alignment-v2-beta1";
/** Venture Alignment v2 (Beta 2) - seit 07.12.2026 die aktuelle Fassung. */
const VENTURE_ALIGNMENT_BETA2_INSTRUMENT_ID: InstrumentId = "venture-alignment-v2-beta2";
/**
 * DIE AKTUELLE Fassung der Vorhaben-Fragen - die eine Stelle, an der gewechselt wird (in der Datenbank:
 * `public.current_venture_instrument()`). Seit 07.12.2026 Beta 2. Alle Leser des Vorhaben-Moduls meinen diese Fassung;
 * wer ausdrücklich Beta 1 meint (Übernahme), schreibt `VENTURE_ALIGNMENT_BETA1_INSTRUMENT_ID`.
 */
export const VENTURE_ALIGNMENT_BETA_INSTRUMENT_ID: InstrumentId = VENTURE_ALIGNMENT_BETA2_INSTRUMENT_ID;

export function isInstrumentId(value: unknown): value is InstrumentId {
  return typeof value === "string" && (INSTRUMENT_IDS as readonly string[]).includes(value);
}

/**
 * Darf diese Auswertung diese Antworten rechnen?
 *
 * WIRFT, STATT ZU RATEN. Eine Auswertung, die auf eine unbekannte Fassung
 * trifft, hat zwei Möglichkeiten: abbrechen oder so tun, als wäre es die
 * eigene. Das Zweite ist genau die stille Umdeutung, gegen die diese ganze
 * Vorbereitung gebaut ist - deshalb das Erste.
 */
export function assertInstrument(actual: string | null | undefined, expected: InstrumentId) {
  if (actual !== expected) {
    throw new Error(
      `instrument_mismatch: erwartet ${expected}, bekommen ${actual ?? "nichts"}`
    );
  }
}
