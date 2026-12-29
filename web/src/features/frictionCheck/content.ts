/**
 * Founder Friction Check – Inhalt (Fassung 2.0.0 vom 28.12.2026, von Maria geliefert als founder-friction-check-v2.json).
 *
 * Uebernommen wie geliefert, mit den am 28.12.2026 abgestimmten Aenderungen:
 *  - "Gruendende"/neutrale Formen statt Doppelpunkt-Form (einzige Stelle: "Mentor:in" in b5_q2_rat);
 *  - "Was zusammenhaengen koennte" statt "Auffaellig bei dir";
 *  - Datenschutzsatz im Einstieg passt zum tatsaechlichen Datenfluss (anonym zaehlen, Antworten nur mit Ja).
 *
 * Reflexionsangebot, kein Test: keine Punkte, keine Prozente, keine Typen. Die Zustaende (klar, reibung, ...) sind
 * Schluessel fuer die Auswertung und erscheinen nie in der Oberflaeche.
 */

export const CONTENT_VERSION = "2.1.0";

export const WORLD_KEYS = ["identity", "courage", "action", "cofounder", "team", "decision", "resilience", "leadership"] as const;
export type WorldKey = (typeof WORLD_KEYS)[number];

export const ANSWER_STATES = ["klar", "reibung", "rahmen", "unklar", "uebersprungen", "weiss_nicht"] as const;
export type AnswerState = (typeof ANSWER_STATES)[number];
export const MAP_STATES = ["klar", "reibung", "rahmen", "unklar"] as const;
export type MapState = (typeof MAP_STATES)[number];

export const STAGE_IDS = ["idea", "solo", "search", "team", "lead", "explore"] as const;
export type StageId = (typeof STAGE_IDS)[number];
export const GOAL_IDS = ["goal_clarity", "goal_test", "goal_outreach", "goal_cofounder", "goal_conflict", "goal_decision", "goal_organize", "goal_open"] as const;
export type GoalId = (typeof GOAL_IDS)[number];
export const NEED_IDS = ["wissen", "ressourcen", "absprachen", "reflexion", "orientierung", "kombination", "kein_bedarf"] as const;
export type NeedId = (typeof NEED_IDS)[number];

export const SKIP_OPTION = { id: "shared_skip", state: "uebersprungen", label: "Hatte ich zuletzt nicht / überspringen" } as const;
export const UNKNOWN_OPTION = { id: "shared_unknown", state: "weiss_nicht", label: "Weiß ich nicht" } as const;

export type SituationOption = { id: string; state: MapState; label: string; mapLine: string; mirror: string };
export type DeepOne = { id: string; label: string; text: string; wenn: string };
export type DeepTwo = { id: string; label: string; text: string; dann: string; check: string; safety?: boolean };
export type WorkshopHint = { title: string; onlyIfQ1?: string; excludedOnSafety?: boolean };
export type World = {
  key: WorldKey;
  title: string;
  headline: string;
  intro: string;
  question: string;
  options: SituationOption[];
  q1: { question: string; options: DeepOne[] };
  q2: { question: string; note?: string; options: DeepTwo[] };
  workshops: WorkshopHint[];
  /** Blog-Kategorie (seit 20270716120000) fuer "Passende Artikel lesen" - nur wenn dort etwas veroeffentlicht ist. */
  blogCategory: string;
  /** Ziel fuer "In Made2Found vertiefen" (nur mit Konto, nichts wird uebernommen oder vorausgefuellt). */
  platformPath: string;
};

export const STAGES: { id: StageId; label: string; worlds: WorldKey[]; optional: WorldKey[] }[] = [
  { id: "idea", label: "Ich denke darüber nach, irgendwann zu gründen.", worlds: ["identity", "courage", "action", "decision", "resilience"], optional: ["cofounder", "team", "leadership"] },
  { id: "solo", label: "Ich arbeite bereits allein an einer Idee oder einem Unternehmen.", worlds: ["identity", "courage", "action", "decision", "resilience"], optional: ["cofounder", "team", "leadership"] },
  { id: "search", label: "Ich suche eine Person, mit der ich gründen könnte.", worlds: ["identity", "courage", "action", "cofounder", "decision", "resilience"], optional: ["team", "leadership"] },
  { id: "team", label: "Ich gründe oder arbeite bereits mit anderen zusammen.", worlds: ["identity", "courage", "action", "cofounder", "team", "decision", "resilience"], optional: ["leadership"] },
  { id: "lead", label: "Ich baue bereits ein Team auf oder trage Führungsverantwortung.", worlds: ["identity", "courage", "action", "cofounder", "team", "decision", "resilience", "leadership"], optional: [] },
  { id: "explore", label: "Ich möchte erst mal schauen, ob das hier etwas für mich ist.", worlds: ["identity", "courage", "action", "decision", "resilience"], optional: ["cofounder", "team", "leadership"] },
];

export const GOALS: { id: GoalId; label: string; lead: string }[] = [
  { id: "goal_clarity", label: "Klarer sehen, ob oder wie ich gründen möchte.", lead: "Du möchtest in den nächsten zwei Wochen klarer sehen, ob oder wie du gründen möchtest." },
  { id: "goal_test", label: "Ein Angebot, eine Idee oder ein Produkt erstmals mit anderen testen.", lead: "Du möchtest in den nächsten zwei Wochen eine Idee oder ein Angebot erstmals mit anderen testen." },
  { id: "goal_outreach", label: "Mit Menschen über mein Angebot sprechen oder einen Auftrag gewinnen.", lead: "Du möchtest in den nächsten zwei Wochen mit Menschen über dein Angebot sprechen oder einen Auftrag gewinnen." },
  { id: "goal_cofounder", label: "Passende Mitgründende oder Unterstützung finden.", lead: "Du möchtest in den nächsten zwei Wochen passende Mitgründende oder Unterstützung finden." },
  { id: "goal_conflict", label: "Eine schwierige Frage der Zusammenarbeit klären.", lead: "Du möchtest in den nächsten zwei Wochen eine schwierige Frage der Zusammenarbeit klären." },
  { id: "goal_decision", label: "Eine Entscheidung treffen, die ich bisher verschoben habe.", lead: "Du möchtest in den nächsten zwei Wochen eine Entscheidung treffen, die du bisher verschoben hast." },
  { id: "goal_organize", label: "Meine Aufgaben, Zeit oder Verantwortung anders organisieren.", lead: "Du möchtest in den nächsten zwei Wochen deine Aufgaben, Zeit oder Verantwortung anders organisieren." },
  { id: "goal_open", label: "Etwas anderes / noch unklar.", lead: "Du hast dein Ziel für die nächsten zwei Wochen noch offen gelassen." },
];

export const NEEDS: { id: NeedId; label: string; mode: "need" | "exercise" | "neutral"; copy: string | null; action: string | null; quietSelling: boolean }[] = [
  { id: "wissen", label: "Ich brauche erst Wissen, eine Fähigkeit oder eine konkrete Information.", mode: "need", copy: "Dir fehlt vor allem Wissen oder eine konkrete Information – das ist eine praktische Hürde, keine persönliche Blockade.", action: "Benenne die eine fehlende Information und such dir genau eine Quelle, eine Person oder einen Termin dafür.", quietSelling: true },
  { id: "ressourcen", label: "Mir fehlen momentan Zeit, Geld, Zugang, Energie oder andere Voraussetzungen.", mode: "need", copy: "Gerade passen deine Voraussetzungen nicht zur Aufgabe. Mehr Disziplin oder Motivation löst keinen echten Engpass.", action: "Schraube die Anforderung kleiner oder such gezielt Hilfe für diesen einen Engpass. Bei Geld- oder Risikofragen: neutrale Gründungs- oder Finanzberatung hinzuziehen.", quietSelling: true },
  { id: "absprachen", label: "Ich brauche eine klare Zuständigkeit, eine Absprache oder eine Entscheidung mit anderen.", mode: "need", copy: "Hier hängt es an einer Absprache oder Entscheidungsbefugnis. Vielleicht braucht es erst ein geklärtes Miteinander.", action: "Benenne die offene Zuständigkeit oder Entscheidung und wähle einen Rahmen zur Klärung. Wenn ein Gespräch nicht sicher wirkt, hol dir unabhängigen Rat.", quietSelling: false },
  { id: "reflexion", label: "Ich möchte genauer verstehen, was mich zurückhält, obwohl ein kleiner Schritt möglich wäre.", mode: "exercise", copy: "Der nächste Schritt wäre grundsätzlich machbar, hakt aber noch. Es lohnt sich, kurz hinzuschauen, was dich gerade bremst.", action: null, quietSelling: false },
  { id: "orientierung", label: "Ich weiß noch nicht, was für mich gerade die richtige Richtung ist.", mode: "need", copy: "Die Richtung oder nächste Aufgabe ist noch offen – da wäre reiner Umsetzungsdruck zu früh.", action: "Skizziere zwei realistische Optionen und notiere, was du zuerst herausfinden willst, bevor du dich festlegst.", quietSelling: false },
  { id: "kombination", label: "Es sind mehrere Dinge, oder ich kann sie gerade nicht auseinanderhalten.", mode: "need", copy: "Mehrere Hürden greifen ineinander. Das ist im Gründen völlig normal.", action: "Trenne zwei Dinge auf einem Blatt: Was fehlt tatsächlich von außen? Und was wäre auch dann noch schwierig, wenn das gelöst wäre? Wähle eine Frage davon für diese Woche.", quietSelling: false },
  { id: "kein_bedarf", label: "Eigentlich ist gerade nichts zu tun; ich wollte mich nur orientieren.", mode: "neutral", copy: null, action: null, quietSelling: true },
];

export const MAP_GROUPS: { id: MapState; title: string; description: string }[] = [
  { id: "klar", title: "Läuft gerade rund", description: "Situationen, in denen du zuletzt einen klaren Schritt beschrieben hast." },
  { id: "reibung", title: "Hier hakt es im Ablauf", description: "Situationen, in denen ein konkreter Schritt ins Stocken geraten ist." },
  { id: "rahmen", title: "Hier bremst der Rahmen", description: "Situationen mit fehlenden Voraussetzungen, Zeit, Befugnis oder Informationen." },
  { id: "unklar", title: "Noch offen", description: "Situationen, in denen Richtung, Kriterien oder Rollen noch nicht feststehen." },
];

export type Pattern =
  | { id: string; kind: "together"; label: string; all: { world: WorldKey; states: MapState[] }[]; text: string }
  | { id: string; kind: "second_look"; label: string; focusStates: MapState[]; needs: NeedId[]; text: string };

const TOGETHER = "Was zusammenhängen könnte";
const SECOND = "Ein zweiter Blick";

/** In dieser Reihenfolge geprueft; es erscheint hoechstens eines. */
export const PATTERNS: Pattern[] = [
  { id: "pattern_team_leadership", kind: "together", label: TOGETHER, all: [{ world: "team", states: ["reibung"] }, { world: "leadership", states: ["reibung"] }], text: "Wiederkehrende Reibung trifft auf Aufgaben, die wieder bei dir landen. Oft bringt eine kurze Entscheidungsregel mehr als das nächste Grundsatzgespräch." },
  { id: "pattern_action_resilience", kind: "together", label: TOGETHER, all: [{ world: "action", states: ["reibung"] }, { world: "resilience", states: ["rahmen", "reibung"] }], text: "Was im Alltag wie Aufschieben wirkt, fällt bei dir mit knapper Zeit oder Kraft zusammen. Schau erst, was wegfallen darf, bevor du dich zu mehr Disziplin antreibst." },
  { id: "pattern_action_courage", kind: "together", label: TOGETHER, all: [{ world: "action", states: ["reibung"] }, { world: "courage", states: ["reibung"] }], text: "Aufgaben bleiben vor allem dann liegen, wenn sie nach außen sichtbar werden. Oft hilft es, „Vorbereiten“ und „Absenden“ als zwei getrennte Schritte zu behandeln." },
  { id: "pattern_cofounder_decision", kind: "together", label: TOGETHER, all: [{ world: "cofounder", states: ["reibung", "unklar"] }, { world: "decision", states: ["reibung"] }], text: "Eine offene Entscheidung läuft parallel zu noch ungeklärten Erwartungen in der Zusammenarbeit. Klärt erst, wie ihr entscheidet, dann was." },
  { id: "pattern_identity_courage", kind: "together", label: TOGETHER, all: [{ world: "identity", states: ["reibung"] }, { world: "courage", states: ["reibung"] }], text: "Wenn die eigene Rolle noch zu klein wirkt, fällt auch das Rausgehen schwerer. Ein kurzer, ehrlicher Satz zu dem, was du schon einbringst, nimmt Druck raus." },
  { id: "pattern_second_look_rahmen_reflexion", kind: "second_look", label: SECOND, focusStates: ["rahmen"], needs: ["reflexion"], text: "In der Situation hast du eine fehlende Voraussetzung beschrieben, als Hebel aber Reflexion gewählt. Beides kann zugleich stimmen – entscheide dich für diese Woche bewusst für einen der beiden Wege." },
  { id: "pattern_second_look_reibung_ressourcen", kind: "second_look", label: SECOND, focusStates: ["reibung"], needs: ["ressourcen"], text: "In der Situation hast du ein Muster im Ablauf beschrieben, als Hebel aber fehlende Voraussetzungen gewählt. Beides kann zusammenhängen – kläre zuerst, welche reale Grenze dir im Weg steht." },
];

export const SAFETY_BANNER = "Du musst kein Gespräch erzwingen, das sich gerade nicht sicher oder stimmig anfühlt. Unabhängige Unterstützung von außen kann der bessere erste Schritt sein.";

/** Kurze Rueckmeldung unter einer Karte, sobald etwas gewaehlt ist: je Zustand zwei Saetze im Wechsel, wertet nicht, verspricht nichts. */
export const CARD_ECHO: Record<AnswerState, readonly [string, string]> = {
  klar: ["Schön. Das darfst du erst einmal mitnehmen.", "Gut zu wissen. Das trägt dich gerade."],
  reibung: ["Kennen viele. Merk es dir, falls du gleich hier ansetzen willst.", "Ehrliche Antwort. Wo du ansetzt, entscheidest du am Ende selbst."],
  rahmen: ["Okay. Da bremst eher der Rahmen als du selbst.", "Verstanden. Das liegt nicht nur an dir."],
  unklar: ["Auch gut. Offen ist ein ehrlicher Zwischenstand.", "Völlig in Ordnung. Nicht alles muss schon klar sein."],
  uebersprungen: ["Passt. Dann lassen wir das diesmal weg.", "Kein Problem. Weiter geht's."],
  weiss_nicht: ["Passt. Dann lassen wir das diesmal weg.", "Kein Problem. Weiter geht's."],
};

export const COPY = {
  title: "Founder Friction Check",
  landing: {
    kicker: "Founder Friction Check",
    headline: ["Was hält dich gerade", "wirklich auf?"],
    lead: [
      "Du willst ein Unternehmen aufbauen, hast eine Idee oder bist längst mittendrin. Und manchmal merkst du, dass es gar nicht an der nächsten Businessplan-Vorlage liegt.",
      "Vielleicht weißt du, was du tun müsstest, aber etwas hält dich davon ab. Vielleicht fehlen dir die richtigen Menschen, klare Absprachen, Zeit oder Informationen. Vielleicht ist da auch einfach eine Entscheidung, die du schon viel zu lange mit dir herumträgst.",
      "Mit dem Founder Friction Check kannst du deine aktuelle Gründungssituation aus einer anderen Perspektive betrachten. Du gehst durch konkrete Situationen, wählst aus, was dich gerade beschäftigt, und bekommst eine kleine persönliche Landkarte mit einem nächsten Schritt, den du selbst ausprobieren kannst.",
    ],
    start: "Meinen Gründungs-Check starten",
    meta: "Kostenlos · ohne Konto · Ergebnis direkt auf dem Bildschirm · ca. 5–7 Minuten",
    disclaimer: "Hier geht es um deine aktuelle Situation – nicht darum, ob du zum Gründen gemacht bist. Ein Reflexionscheck, kein psychologischer Test.",
    privacy: "Deine Antworten bleiben in diesem Browserfenster – außer du lässt dir am Ende dein Ergebnis schicken; dann nutzen wir sie nur für diese eine Mail und speichern sie nicht. Wir zählen nur anonym, wie viele den Check starten und wie weit sie kommen. Deine Antworten fließen nur in unsere Statistik ein, wenn du am Ende ausdrücklich Ja sagst – auch dann ohne Namen, E-Mail oder IP-Adresse.",
    preview: "Vorschau – noch nicht veröffentlicht",
  },
  stage: { question: "Wo stehst du gerade?" },
  goal: { question: "Was würdest du in den kommenden zwei Wochen am liebsten voranbringen?", hint: "Die Auswahl hilft nur dabei, dein Ergebnis passend zu formulieren." },
  extra: {
    question: "Möchtest du noch weitere Situationen anschauen?",
    hint: "Diese Themen passen nicht immer zu deiner Phase. Wenn sie dich trotzdem beschäftigen, nimm sie dazu.",
    none: "Nein, weiter",
    add: "Diese dazunehmen",
  },
  focus: {
    heading: "Was davon möchtest du zuerst angehen?",
    withCandidates: "Hier stehen die Bereiche, in denen du gerade Reibung, fehlende Voraussetzungen oder offene Fragen beschrieben hast. Such dir ein Thema aus – oder ein ganz anderes.",
    withoutCandidates: "Du hast für diese Situationen gerade keinen konkreten Engpass beschrieben. Möchtest du trotzdem ein Thema erkunden?",
    others: "Ein anderes Thema erkunden",
    later: "Optional kannst du dir ein zweites Thema gedanklich für später merken.",
    neutral: "Im Moment nichts",
  },
  need: { heading: "Stell dir vor, du könntest das Thema morgen angehen. Was müsste vorher passieren?" },
  nav: {
    back: "Zurück",
    next: "Weiter",
    keys: "Tasten 1–4",
    sections: ["Deine Lage", "Was zuletzt passiert ist", "Dein Schritt"] as const,
    section: (n: number, label: string) => `Abschnitt ${n} von 3: ${label}`,
  },
  result: {
    heading: "Hier ist dein persönlicher nächster Schritt",
    mapHeading: "Deine Reibungslandkarte",
    mapEmpty: "In dieser Gruppe steht gerade nichts.",
    skipped: (count: number) => `${count} ${count === 1 ? "Situation hast" : "Situationen hast"} du übersprungen oder offen gelassen.`,
    focusKicker: "Dein Thema",
    focusTag: "Dein Fokus",
    detailKicker: "Dein Sternbild im Detail",
    detailTitle: "Was du zuletzt erlebt hast",
    researchHeading: "Was dahinter steckt",
    skippedCard: "Kam zuletzt nicht vor. Völlig in Ordnung.",
    unknownCard: "Hast du offen gelassen. Auch das ist eine Antwort.",
    stepHeading: "Dein nächster Schritt",
    optionalToggle: "Falls du zusätzlich inhaltlich draufschauen willst",
    planHeading: "Mein Plan für die nächsten 7 Tage",
    planCheck: "Woran ich merke, dass ich es ausprobiert habe:",
    planEdit: "Pass den Satz so an, dass er zu dir passt. Deine Änderungen bleiben in diesem Fenster und erscheinen in der Druckansicht; die Mail enthält den Vorschlag.",
    wenn: "Wenn …",
    dann: "dann …",
    footer: "Momentaufnahme deiner eigenen Einschätzung. Ein Reflexionscheck, kein psychologischer Test. Du kannst dein Thema jederzeit ändern – und auch erst einmal abzuwarten darf der richtige Schritt sein.",
    print: "Als PDF speichern oder drucken",
    changeTopic: "Anderes Thema wählen",
    reset: "Check neu starten",
    resetWarning: "Wenn du neu startest oder dieses Fenster schließt, gehen deine bisherigen Antworten verloren.",
    printedOn: (date: string) => `Founder Friction Check · ${date}`,
  },
  neutral: {
    heading: "Du hast gerade keinen konkreten Engpass gewählt.",
    body: "Du musst kein Problem finden, nur weil du einen Check gemacht hast. Wenn du möchtest, nimm dir für die kommenden zwei Wochen eine kleine Frage mit:",
    questions: [
      "Was möchte ich über mein Vorhaben als Nächstes herausfinden?",
      "Welche Information wäre dabei wirklich wertvoll?",
      "Womit möchte ich mich bewusst noch nicht beschäftigen?",
    ],
  },
  keep: {
    heading: "Lust, weiterzudenken?",
    body: "Alle zwei Wochen bekommst du einen kleinen Einblick in die menschliche Seite des Gründens: echte Fragen, psychologische Forschung, Geschichten und eine Übung, mit der du etwas anfangen kannst. Auch dann, wenn du noch ganz am Anfang stehst.",
    email: "Deine E-Mail-Adresse",
    wantNewsletter: "Ja, ich möchte den Newsletter (alle zwei Wochen).",
    wantResult: "Schick mir mein Ergebnis einmal per Mail.",
    submit: "Abschicken",
    submitNewsletter: "Newsletter abonnieren",
    submitResult: "Ergebnis zuschicken",
    submitBoth: "Abonnieren und Ergebnis schicken",
    legal: "Für den Newsletter bekommst du eine Bestätigungsmail; die Anmeldung gilt erst nach deiner Bestätigung, Abmeldung jederzeit. Dein Ergebnis schicken wir einmal an diese Adresse und speichern es nicht. Dein Check-Ergebnis wird nicht zusammen mit der Adresse gespeichert.",
    pickOne: "Wähl bitte aus, was wir dir schicken sollen.",
    results: {
      sent: "Ist unterwegs. Schau gleich in dein Postfach.",
      resultSent: "Dein Ergebnis ist unterwegs.",
      newsletterSent: "Fast geschafft: Bitte bestätige den Newsletter in der Mail, die wir dir gerade geschickt haben.",
      invalid: "Diese E-Mail-Adresse sieht nicht vollständig aus.",
      rate: "Gerade kommen sehr viele Anfragen. Versuch es bitte in ein paar Minuten noch einmal.",
      error: "Das hat leider nicht geklappt. Versuch es bitte später noch einmal.",
      resultFailed: "Dein Ergebnis konnten wir gerade nicht mitschicken. Speicher es dir am besten unten als PDF.",
    },
  },
  stats: {
    heading: "Hilfst du uns, den Check besser zu machen?",
    body: "Dürfen wir deine Antworten anonym mitzählen? Ohne Namen, ohne E-Mail, ohne IP-Adresse – nur damit wir sehen, was Gründende gerade beschäftigt.",
    yes: "Ja, anonym mitzählen",
    no: "Nein, lieber nicht",
    thanks: "Danke! Deine Antworten zählen anonym mit.",
    declined: "Alles klar, deine Antworten bleiben nur bei dir.",
  },
  more: {
    heading: "Wenn du tiefer einsteigen willst",
    platform: "In Made2Found vertiefen",
    platformNote: "Deine Antworten aus dem Check werden dort nicht übernommen.",
    article: "Passende Artikel lesen",
    workshop: (title: string) => `Workshop kennenlernen: ${title}`,
    about: "Mehr über Made2Found erfahren",
  },
} as const;

export const WORLDS: World[] = [
  {
    key: "identity",
    title: "Deinen Platz finden",
    headline: "Du möchtest deinen Platz im Gründen klarer sehen.",
    intro: "Denk an die letzte Begegnung, in der dich jemand gefragt hat, woran du arbeitest und warum du die richtige Person dafür bist.",
    question: "Was kommt dem, was tatsächlich passiert ist, am nächsten?",
    options: [
      { id: "b1_reibung", state: "reibung", label: "Ich habe mich zurückgehalten, obwohl ich einiges mitbringe.", mapLine: "Du hast dich eher zurückgehalten, obwohl du Erfahrung mitbringst.", mirror: "In deinem letzten Gespräch über dein Vorhaben hast du dich eher zurückgehalten, obwohl du Erfahrung mitbringst." },
      { id: "b1_klar", state: "klar", label: "Ich habe erzählt, was ich vorhabe, was ich kann und was ich noch lernen will.", mapLine: "Du konntest klar sagen, was du einbringst und was noch offen ist.", mirror: "In deinem letzten Gespräch hast du schon klar erzählt, was du mitbringst und was noch offen ist." },
      { id: "b1_rahmen", state: "rahmen", label: "Für mein Vorhaben fehlt mir wirklich noch eine Qualifikation oder Erfahrung.", mapLine: "Dir fehlt tatsächlich noch eine Qualifikation oder Erfahrung.", mirror: "In deinem letzten Gespräch über dein Vorhaben ist dir aufgefallen, dass dir noch eine konkrete Qualifikation oder Erfahrung fehlt." },
      { id: "b1_unklar", state: "unklar", label: "Ich wusste noch nicht, welche Rolle oder Richtung zu mir passt.", mapLine: "Welche Rolle oder Richtung zu dir passt, ist noch offen.", mirror: "In deinem letzten Gespräch über dein Vorhaben war dir noch nicht klar, welche Rolle oder Richtung zu dir passt." },
    ],
    q1: {
      question: "Was wäre im Moment am hilfreichsten?",
      options: [
        { id: "b1_q1_anerkennen", label: "Eigene Leistungen überhaupt mal anerkennen", text: "Eigene Erfahrungen als Stärke zu zählen, fällt leichter, wenn sie konkret aufgeschrieben sind statt nur im Kopf.", wenn: "ich merke, dass ich meine eigene Erfahrung kleinrede" },
        { id: "b1_q1_faehigkeit", label: "Eine konkrete Fähigkeit entwickeln", text: "Manchmal fehlt kein Selbstvertrauen, sondern ganz praktisch ein Baustein – der lässt sich gezielt aufbauen.", wenn: "mir auffällt, dass mir noch ein konkreter Baustein fehlt" },
        { id: "b1_q1_richtung", label: "Klären, was ich eigentlich will", text: "Solange deine gewünschte Rolle noch vage ist, lässt sie sich kaum klar nach außen erzählen.", wenn: "ich wieder unsicher bin, welche Rolle zu mir passt" },
        { id: "b1_q1_feedback", label: "Rückmeldung von einer Person, die mich gut kennt", text: "Ein fremder Blick auf echte Beispiele zeigt oft Muster, die man bei sich selbst längst als selbstverständlich abtut.", wenn: "ich das Gefühl habe, mein eigenes Bild dreht sich im Kreis" },
        { id: "b1_q1_offen", label: "Etwas anderes / noch unklar", text: "Es muss noch nicht sofort der eine Grund feststehen – ein kleines erstes Zeichen reicht zum Start.", wenn: "ich diesen Moment im Gespräch wieder bemerke" },
      ],
    },
    q2: {
      question: "Welcher kleine Schritt passt jetzt am ehesten?",
      note: "Wenn du magst, schreib dir deinen eigenen Satz auf Papier. Hier wird keine Texteingabe gespeichert.",
      options: [
        { id: "b1_q2_satz", label: "Zwei Sätze über meine Stärken und eine offene Frage notieren", text: "Notiere eine Situation, in der du ein Problem gelöst hast, die Fähigkeit dahinter und eine Aufgabe, bei der du dir Unterstützung wünschst.", dann: "nenne ich zwei konkrete Dinge, die ich schon kann, und eine Frage, bei der ich Hilfe suche", check: "Die zwei Sätze stehen in meinen eigenen Worten auf einem Blatt." },
        { id: "b1_q2_baustein", label: "Einen kleinen Lernschritt oder Kontakt zum Üben suchen", text: "Such dir genau einen kleinen Baustein, den du in den nächsten zwei Wochen praktisch ausprobieren kannst.", dann: "wähle ich eine kleine Aufgabe, in der ich genau diesen Baustein übe", check: "Ich habe den Übungsschritt oder einen Austausch fest eingeplant." },
        { id: "b1_q2_rolle", label: "Drei Aufgaben markieren, die ich gern übernehme – und zwei, die nicht", text: "Schreibe kurz auf, bei welchen drei Aufgaben du Energie gewinnst und welche zwei du bewusst abgeben möchtest.", dann: "schaue ich auf meine Liste mit den drei Aufgaben, die wirklich zu mir passen", check: "Meine drei Kernaufgaben sind klar benannt." },
        { id: "b1_q2_fragen", label: "Eine vertraute Person um ein konkretes Beispiel bitten", text: "Frag eine Person, die dich bei der Arbeit erlebt hat: „Bei welcher Aufgabe hast du mich zuletzt besonders stark erlebt?“", dann: "frage ich eine vertraute Person nach einer konkreten Situation statt nach einer allgemeinen Meinung", check: "Ich habe die Frage abgeschickt oder im Gespräch gestellt." },
        { id: "b1_q2_offen", label: "Erst mal einen Gedanken für mich sammeln", text: "Lass die Frage zwei Tage liegen und notiere abends in einem Satz, wann du dich bei der Arbeit stimmig gefühlt hast.", dann: "halte ich kurz inne und notiere abends einen Moment, der sich stimmig angefühlt hat", check: "Mindestens ein Moment steht notiert." },
      ],
    },
    workshops: [{ title: "Würdest du mit dir selbst gründen?" }],
    blogCategory: "du-und-das-gruenden",
    platformPath: "/me/profile",
  },
  {
    key: "courage",
    title: "Sichtbar werden",
    headline: "Du möchtest dich zeigen können, ohne dich verstellen zu müssen.",
    intro: "Denk an das letzte Mal, als du jemanden auf dein Angebot, deine Idee oder deine Arbeit aufmerksam machen wolltest (E-Mail, Anruf, Preis oder Gespräch).",
    question: "Was ist tatsächlich passiert?",
    options: [
      { id: "b2_rahmen", state: "rahmen", label: "Ich habe bewusst gewartet, weil Kontakte, Budget oder Timing nicht passten.", mapLine: "Du hast abgewartet, weil Kontakte oder Rahmen noch nicht passten.", mirror: "Als du zuletzt nach außen gehen wolltest, passten Kontakte, Budget oder Rahmenbedingungen noch nicht." },
      { id: "b2_unklar", state: "unklar", label: "Mir war unklar, wen ich ansprechen oder was ich anbieten soll.", mapLine: "Wen du ansprechen oder was du anbieten willst, war noch offen.", mirror: "Als du zuletzt nach außen gehen wolltest, war noch nicht klar, wen du ansprechen oder was du konkret anbieten solltest." },
      { id: "b2_reibung", state: "reibung", label: "Ich habe weiter gefeilt oder verschoben, weil es sich noch nicht rund anfühlte.", mapLine: "Du hast weiter gefeilt oder verschoben, obwohl genug Informationen da waren.", mirror: "Als du zuletzt nach außen gehen wolltest, hast du noch einmal gefeilt oder verschoben, weil es sich noch nicht rund genug anfühlte." },
      { id: "b2_klar", state: "klar", label: "Ich habe den Kontakt gemacht oder einen Termin vereinbart.", mapLine: "Du hast den Kontakt gemacht oder fest terminiert.", mirror: "Als du zuletzt nach außen gehen wolltest, hast du den Kontakt gemacht oder fest terminiert." },
    ],
    q1: {
      question: "Was wäre an dem Kontakt gerade am schwierigsten?",
      options: [
        { id: "b2_q1_nein", label: "Ein Nein bekommen", text: "Ein Nein fühlt sich leicht nach Ablehnung der eigenen Person an – oft ist es nur ein „jetzt nicht“ oder „nicht mein Bedarf“.", wenn: "ich merke, dass ich eine Nachricht wegen der Angst vor einem Nein zurückhalte" },
        { id: "b2_q1_frage", label: "Eine Frage nicht beantworten können", text: "Du musst nicht auf jede Frage sofort eine fertige Antwort haben – ein offenes „Das kläre ich und melde mich“ reicht.", wenn: "ich Angst habe, auf eine mögliche Rückfrage keine Antwort zu kennen" },
        { id: "b2_q1_preis", label: "Über meinen Preis sprechen", text: "Über Geld zu sprechen wird oft dann schwer, wenn der Preis unklar begründet ist oder man sich innerlich dafür entschuldigt.", wenn: "ich merke, dass ich meinen Preis abschwächen oder mich dafür entschuldigen will" },
        { id: "b2_q1_kontakte", label: "Keine passenden Kontakte haben", text: "Wenn noch unklar ist, wer dein Gegenüber ist, hilft kein Mut-Training, sondern ein sauberer Suchschritt.", wenn: "ich merke, dass mir einfach passende Ansprechpersonen fehlen" },
        { id: "b2_q1_angebot", label: "Erst mein Angebot klären", text: "Ein Angebot muss nicht perfekt sein, aber es braucht einen verständlichen Kern, bevor sich ein Kontakt lohnt.", wenn: "ich mich schwertue, mein Angebot in zwei Sätzen zu erklären" },
        { id: "b2_q1_offen", label: "Etwas anderes", text: "Es reicht, beim nächsten Versuch nur die eine Hürde zu beobachten, statt sofort alles zu lösen.", wenn: "ich kurz vor dem Absenden zögere" },
      ],
    },
    q2: {
      question: "Welcher kleinere Schritt wäre stimmig?",
      options: [
        { id: "b2_q2_gespraech", label: "Ein unverbindliches kurzes Gespräch anfragen", text: "Formuliere eine Nachricht von vier Sätzen ohne Verkaufsdruck und ohne Entschuldigung – nur mit der Bitte um ein kurzes Gespräch.", dann: "schicke ich eine kurze, sachliche Anfrage für 15 Minuten Austausch raus", check: "Die Nachricht ist entworfen – und ich entscheide bewusst über den Versand." },
        { id: "b2_q2_frage", label: "Eine sachliche Frage vorbereiten", text: "Tausche den Pitch gegen eine einzige offene Frage, die dich wirklich interessiert.", dann: "sende ich statt eines fertigen Angebots genau eine konkrete Frage", check: "Eine offene Frage steht versandfertig da." },
        { id: "b2_q2_preis", label: "Den Preis einmal in sicherem Rahmen laut aussprechen", text: "Sprich deinen Preis samt Ein-Satz-Begründung zweimal laut vor einer vertrauten Person oder nur für dich aus – ohne Zusatz wie „nur“ oder „eigentlich“.", dann: "spreche ich meinen Preis klar und ohne einschränkende Wörter einmal laut aus", check: "Der Satz mit dem Preis sitzt ohne Entschuldigungsfloskel." },
        { id: "b2_q2_info", label: "Erst eine fehlende Information oder Kontaktliste beschaffen", text: "Notiere dir drei Namen oder Organisationen, die wirklich passen könnten, statt nach der perfekten Liste zu suchen.", dann: "suche ich mir gezielt drei konkrete Namen oder Infos, bevor ich weiter feile", check: "Drei konkrete Anknüpfungspunkte stehen fest." },
        { id: "b2_q2_offen", label: "Den Entwurf speichern und bewusst entscheiden", text: "Lies deinen Entwurf morgen einmal durch, streiche überflüssige Abschwächungen und entscheide dann bewusst: senden oder noch ändern.", dann: "lege ich einen festen Zeitpunkt fest, zu dem ich bewusst entscheide, ob die Nachricht rausgeht", check: "Ein Entscheidungszeitpunkt ist gesetzt." },
      ],
    },
    workshops: [
      { title: "Preisgespräch ohne Entschuldigung", onlyIfQ1: "b2_q1_preis" },
      { title: "Der Anruf, den du seit drei Wochen aufschiebst" },
      { title: "Der Pitch, der sich nach dir anhört" },
    ],
    blogCategory: "du-und-das-gruenden",
    platformPath: "/me/profile",
  },
  {
    key: "action",
    title: "Ins Tun kommen",
    headline: "Du möchtest die Lücke zwischen Wissen und Tun kleiner machen.",
    intro: "Schau auf deine letzte Arbeitswoche und eine Aufgabe, die für deine Gründung wirklich wichtig war.",
    question: "Was ist damit tatsächlich passiert?",
    options: [
      { id: "b3_unklar", state: "unklar", label: "Ich wusste nicht, was gerade die wichtigste Aufgabe ist.", mapLine: "Welche Aufgabe gerade wirklich zählt, ist noch offen.", mirror: "In der letzten Woche war noch nicht klar, welche Aufgabe gerade wirklich die wichtigste ist." },
      { id: "b3_rahmen", state: "rahmen", label: "Mir fehlten wirklich Zeit, Energie, Geld oder Infos.", mapLine: "Es fehlten tatsächlich Zeit, Energie, Mittel oder Infos.", mirror: "In der letzten Woche fehlten dir Zeit, Energie, Mittel oder Informationen für eine wichtige Aufgabe." },
      { id: "b3_klar", state: "klar", label: "Ich habe einen wichtigen nächsten Schritt umgesetzt.", mapLine: "Du hast mindestens einen wichtigen Schritt umgesetzt.", mirror: "In der letzten Woche hast du bereits mindestens einen wichtigen Schritt umgesetzt." },
      { id: "b3_reibung", state: "reibung", label: "Ich war viel beschäftigt, nur die eine wichtige Aufgabe blieb liegen.", mapLine: "Du warst viel beschäftigt, die wichtige Aufgabe blieb aber liegen.", mirror: "In der letzten Woche warst du viel beschäftigt, hast aber eine wichtige Aufgabe mehrfach durch andere ersetzt." },
    ],
    q1: {
      question: "Was macht diese Aufgabe aus deiner Sicht gerade besonders zäh?",
      options: [
        { id: "b3_q1_start", label: "Ich weiß nicht, wie ich anfangen soll", text: "Ohne klaren Einstiegspunkt bremst der allererste Schritt stärker als die eigentliche Aufgabe.", wenn: "ich merke, dass ich vor der Aufgabe sitze und nicht weiß, wo ich anfangen soll" },
        { id: "b3_q1_ausgang", label: "Der mögliche Ausgang ist unangenehm", text: "Sobald wichtig ist, wie andere reagieren, fühlt sich ein großer Schritt leicht wie eine Prüfung an.", wenn: "ich die Aufgabe wegschiebe, weil sich der mögliche Ausgang unangenehm anfühlt" },
        { id: "b3_q1_vorbereiten", label: "Ich möchte sie erst noch besser vorbereiten", text: "Gut vorbereitet sein zu wollen ist sinnvoll – das Risiko ist nur, dass Vorbereitung die Handlung ersetzt.", wenn: "ich merke, dass ich eine Aufgabe zum zweiten Mal vorbereite statt loszulegen" },
        { id: "b3_q1_zeitblock", label: "Mir fehlt ein echter Zeitblock", text: "Ohne geschützten Termin verliert die wichtige Aufgabe im Alltag fast immer gegen das Lauteste.", wenn: "ich wieder in Kleinkram rutsche, obwohl die wichtige Aufgabe keinen Termin hat" },
        { id: "b3_q1_sinn", label: "Ich weiß nicht, ob sie gerade sinnvoll ist", text: "Solange offen ist, ob die Aufgabe jetzt wirklich zählt, fällt es schwer, Kraft reinzustecken.", wenn: "ich zögere, weil ich noch nicht sicher bin, ob diese Aufgabe jetzt dran ist" },
        { id: "b3_q1_offen", label: "Etwas anderes", text: "Auch ohne exakten Grund hilft es, den allerersten Griff zu verkleinern.", wenn: "ich mich wieder bei einer Ersatzaufgabe erwische" },
      ],
    },
    q2: {
      question: "Was wäre der kleinste sinnvolle Schritt zum Ausprobieren?",
      options: [
        { id: "b3_q2_15min", label: "15 Minuten anfangen", text: "Stell einen Timer auf 15 Minuten für die erste grobe Fassung – danach darfst du bewusst aufhören.", dann: "stelle ich einen Timer auf 15 Minuten und starte nur mit der ersten groben Fassung", check: "Der Timer ist einmal durchgelaufen und es liegt etwas Greifbares vor." },
        { id: "b3_q2_frage", label: "Eine konkrete Frage stellen", text: "Formuliere genau eine Frage, die dich weiterbringt, und notiere, wem du sie stellen kannst.", dann: "halte ich an und formuliere zuerst genau eine konkrete Frage", check: "Eine klare Frage ist aufgeschrieben oder abgeschickt." },
        { id: "b3_q2_version", label: "Eine erste Version testen", text: "Reduziere die Aufgabe auf eine Test-Version, die du in höchstens zwei Stunden jemandem zeigen kannst.", dann: "baue ich eine absichtlich unfertige erste Version, statt am Endstand zu feilen", check: "Eine einfache Test-Version ist sichtbar." },
        { id: "b3_q2_hilfe", label: "Hilfe oder einen Termin organisieren", text: "Reserviere einen konkreten Zeitblock im Kalender oder bitte eine Person um 20 Minuten Rückmeldung.", dann: "blocke ich sofort einen 30-Minuten-Termin im Kalender oder frage um 20 Minuten Rückmeldung", check: "Der Termin steht fest im Kalender." },
        { id: "b3_q2_prio", label: "Erst die Priorität klären", text: "Schreib die eine Aufgabe nach oben und streiche eine andere bewusst von deiner Liste für diese Woche.", dann: "streiche ich erst eine unwichtigere Aufgabe für diese Woche, bevor ich anfange", check: "Eine Aufgabe ist klar priorisiert, eine andere verschoben." },
        { id: "b3_q2_offen", label: "Noch offen", text: "Such dir einen einzigen 15-Minuten-Slot diese Woche, in dem du entscheidest, ob die Aufgabe bleibt oder fliegt.", dann: "prüfe ich in einem kurzen 15-Minuten-Slot, was als Allererstes wirklich nötig ist", check: "Ich habe bewusst entschieden: starten, verkleinern oder streichen." },
      ],
    },
    workshops: [{ title: "Viel gemacht. Nichts bewegt." }],
    blogCategory: "du-und-das-gruenden",
    platformPath: "/dashboard",
  },
  {
    key: "cofounder",
    title: "Gemeinsam gründen",
    headline: "Du möchtest klarer sehen, mit wem und wie du zusammenarbeiten willst.",
    intro: "Denk an dein letztes Gespräch mit jemandem, mit dem du vielleicht gründen würdest oder bereits gründest.",
    question: "Wie habt ihr über die Zusammenarbeit gesprochen?",
    options: [
      { id: "b4_klar", state: "klar", label: "Wir haben Erwartungen und Zeitbudgets konkret abgeglichen.", mapLine: "Ihr habt konkrete Erwartungen und Zeit schon abgeglichen.", mirror: "Im letzten Gespräch habt ihr konkrete Erwartungen und Zeitbudgets bereits abgeglichen." },
      { id: "b4_unklar", state: "unklar", label: "Ich weiß noch nicht, welche Art von Zusammenarbeit mir wichtig ist.", mapLine: "Wie du genau zusammenarbeiten willst, ist noch offen.", mirror: "Zuletzt war dir noch nicht klar, welche Art der Zusammenarbeit dir eigentlich wichtig ist." },
      { id: "b4_rahmen", state: "rahmen", label: "Mir fehlt noch eine passende Person oder der Weg zu ihr.", mapLine: "Es fehlt noch eine passende Person oder der Zugang.", mirror: "Zuletzt fehlte dir noch eine passende Person oder der Zugang zu geeigneten Kontakten." },
      { id: "b4_reibung", state: "reibung", label: "Wir waren uns einig. Ob wir dasselbe meinten, weiß ich nicht.", mapLine: "Ihr schient euch einig, aber die eigentlichen Erwartungen sind vage.", mirror: "Im letzten Gespräch über eine mögliche oder laufende Zusammenarbeit war noch nicht sicher, ob ihr unter ‚einig‘ wirklich dasselbe versteht." },
    ],
    q1: {
      question: "Welche Frage möchtest du vor einer größeren Zusage klären?",
      options: [
        { id: "b4_q1_zeit", label: "Zeit und Einsatz", text: "Unterschiedliche Vorstellungen von Wochenstunden fallen oft erst auf, wenn es zum ersten Mal eng wird.", wenn: "ich merke, dass wir noch nicht über realistische Wochenstunden gesprochen haben" },
        { id: "b4_q1_werte", label: "Werte und Zielbild", text: "Dasselbe Wort – etwa „wachsen“ oder „Qualität“ – kann für zwei Menschen ganz Verschiedenes heißen.", wenn: "wir große Begriffe benutzen, ohne zu prüfen, ob wir dasselbe meinen" },
        { id: "b4_q1_aufgaben", label: "Aufgaben und Fähigkeiten", text: "Sympathie ersetzt keine Klärung, wer welche Bereiche verantwortet – und wer etwas lieber abgibt.", wenn: "wir noch offen lassen, wer welchen Bereich wirklich übernimmt" },
        { id: "b4_q1_geld", label: "Geld und Risiko", text: "Wie viel Risiko jede Person tragen kann, hängt stark von ihrer Lebenslage ab und gehört früh auf den Tisch.", wenn: "wir das Thema Geld und Risiko bisher eher ausklammern" },
        { id: "b4_q1_entscheid", label: "Entscheidungsrechte", text: "Gerade bei 50/50 lohnt sich eine Regel, bevor man zum ersten Mal uneinig ist.", wenn: "wir vor einer Entscheidung merken, dass nicht klar ist, wie wir uns einigen" },
        { id: "b4_q1_test", label: "Den nächsten gemeinsamen Test", text: "Ein gutes Gefühl im Gespräch ist ein schöner Start – echte Zusammenarbeit zeigt sich erst in einer gemeinsamen Aufgabe.", wenn: "wir über die Zukunft reden, ohne etwas Kleines zusammen getestet zu haben" },
        { id: "b4_q1_offen", label: "Etwas anderes", text: "Auch eine offene Einzelfrage ist ein guter Ausgangspunkt für ein konkretes Gespräch.", wenn: "mir im Gespräch wieder eine unausgesprochene Annahme auffällt" },
      ],
    },
    q2: {
      question: "Was wäre ein fairer kleiner Test für euch beide (oder erst für dich)?",
      options: [
        { id: "b4_q2_gespraech", label: "Ein 30-Minuten-Gespräch zu dieser Frage", text: "Beide notieren vorher getrennt in je einem Satz, was sie beitragen können und brauchen – dann vergleicht ihr es in 30 Minuten.", dann: "schlage ich ein 30-Minuten-Gespräch genau zu dieser einen Frage vor", check: "Der Termin steht und beide kennen die Leitfrage vorab." },
        { id: "b4_q2_aufgabe", label: "Eine kleine gemeinsame fiktive Aufgabe", text: "Verabredet eine überschaubare Testaufgabe mit Frist und kurzem Rückblick – keine echten Kundenzusagen, keine Anteilszusage.", dann: "schlage ich eine kleine gemeinsame Aufgabe mit Rückblick-Datum vor", check: "Aufgabe, Verantwortlichkeiten und Rückblick-Datum sind fest." },
        { id: "b4_q2_abgleich", label: "Ein gegenseitiger Erwartungsabgleich auf Papier", text: "Jede Person füllt für sich drei Zeilen aus: „In zwei Wochen kann ich beitragen … · Ich brauche … · Vor einer Zusage möchte ich klären …“.", dann: "fülle ich erst meine drei Zeilen aus und biete an, sie gemeinsam abzugleichen", check: "Meine drei Sätze sind notiert und geteilt, wenn beide einverstanden sind." },
        { id: "b4_q2_suchen", label: "Erst passende Menschen suchen", text: "Beschreib in drei Sätzen, mit welcher Art von Mensch du gern arbeiten würdest – nicht nur welche Fachfähigkeit fehlt.", dann: "halte ich drei Kriterien für eine passende Person fest und teile meine Suche gezielt", check: "Mein Suchbild steht und ist an einem ersten Ort platziert." },
        { id: "b4_q2_stop", label: "Bewusst noch nicht weitergehen", text: "Es ist genauso klug, vor einer Zusage erst Zeit zu lassen oder eine Zusammenarbeit nicht weiterzuverfolgen.", dann: "sage ich freundlich, dass ich vor dem nächsten Schritt noch Bedenkzeit brauche", check: "Meine Grenze oder mein Zeitwunsch ist klar ausgesprochen." },
      ],
    },
    workshops: [{ title: "Wir müssen reden. Am besten vor der Gründung." }],
    blogCategory: "zu-zweit-gruenden",
    platformPath: "/discovery",
  },
  {
    key: "team",
    title: "Im Team klären",
    headline: "Du möchtest nicht zum vierten Mal über dasselbe Thema streiten.",
    intro: "Denk an die letzte schwierige Situation mit einer anderen Person in eurem Projekt oder Unternehmen.",
    question: "Was kommt dem am nächsten?",
    options: [
      { id: "b5_rahmen", state: "rahmen", label: "Ich trug Verantwortung, aber ohne Befugnis oder klare Zuständigkeit.", mapLine: "Zuständigkeit oder Befugnis waren bei dir unklar.", mirror: "Bei der letzten schwierigen Situation im Team trugst du Verantwortung, ohne die nötige Entscheidungsbefugnis oder klare Zuständigkeit." },
      { id: "b5_reibung", state: "reibung", label: "Wir haben darüber geredet, und trotzdem kam es wieder so.", mapLine: "Ein ähnliches Thema kommt immer wieder zurück.", mirror: "Bei der letzten schwierigen Situation im Team kam ein ähnliches Muster erneut auf." },
      { id: "b5_unklar", state: "unklar", label: "Mir war unklar, ob es um die Sache, den Ablauf oder um uns geht.", mapLine: "Ob es um Sache, Ablauf oder Umgang ging, ist noch offen.", mirror: "Bei der letzten schwierigen Situation im Team war noch offen, ob es um die Sache, den Ablauf oder den Umgang miteinander ging." },
      { id: "b5_klar", state: "klar", label: "Wir haben es benannt und abgemacht, was wir nächstes Mal anders machen.", mapLine: "Ihr habt es benannt und etwas konkret geändert.", mirror: "Bei der letzten schwierigen Situation im Team habt ihr benannt, worum es geht, und etwas für das nächste Mal verändert." },
    ],
    q1: {
      question: "Was wäre bei der nächsten ähnlichen Situation für dich am wichtigsten?",
      options: [
        { id: "b5_q1_entscheid", label: "Eine klare Entscheidung", text: "Wiederholte Diskussionen entstehen oft, wenn nicht klar ist, wer das letzte Wort hat oder wann genug geredet wurde.", wenn: "wir uns bei einer ähnlichen Frage wieder im Kreis drehen" },
        { id: "b5_q1_aufgaben", label: "Realistische Aufgabenaufteilung", text: "Manchmal liegt der Streit nicht am Ton, sondern schlicht an zu viel Last auf einer Seite.", wenn: "ich merke, dass die Aufgabenverteilung nicht zu dem passt, was schaffbar ist" },
        { id: "b5_q1_gehoert", label: "Dass mein Anliegen gehört wird", text: "Wenn sich jemand nicht gesehen fühlt, kommt dasselbe Thema selbst nach einer Sachlösung wieder zurück.", wenn: "ich das Gefühl habe, mein Punkt wird im Gespräch übergangen" },
        { id: "b5_q1_regel", label: "Eine Regel, auf die wir uns verlassen können", text: "Einmalige Absprachen verpuffen im Alltag schnell – eine kleine feste Regel entlastet beide Seiten.", wenn: "ich merke, dass eine mündliche Absprache wieder untergeht" },
        { id: "b5_q1_respekt", label: "Respekt oder professionelle Distanz", text: "Wenn ein Gespräch persönlich wird, ist das ein Zeichen, erst den Rahmen zu schützen, bevor man die Sache klärt.", wenn: "mir auffällt, dass der Ton persönlich oder respektlos wird" },
        { id: "b5_q1_offen", label: "Etwas anderes", text: "Erst auseinanderzuhalten, worum es dir eigentlich geht, bringt oft schon die halbe Entlastung.", wenn: "eine ähnliche Situation wieder auftaucht" },
      ],
    },
    q2: {
      question: "Welcher nächste Schritt fühlt sich für dich angemessen an?",
      options: [
        { id: "b5_q2_abmachung", label: "Eine konkrete Abmachung ansprechen", text: "Trennt kurz drei Sätze: „Worum ging es mir? · Welche Regel hatte ich vorausgesetzt? · Was wünsche ich mir beim nächsten Mal?“ und macht daraus eine überprüfbare Abmachung mit Datum.", dann: "schlage ich vor, genau eine konkrete Abmachung mit Prüftermin aufzuschreiben", check: "Eine kleine Regel („Bei X entscheidet Y, am Datum schauen wir drauf“) steht." },
        { id: "b5_q2_sortieren", label: "Erst für mich sortieren, worum es geht", text: "Notiere allein in drei Stichpunkten: Sachfrage, Ablauf, Umgang miteinander. Erst dann entscheiden, ob und wie du das Gespräch öffnest.", dann: "sortiere ich erst allein, ob es um die Sache, den Ablauf oder unseren Umgang geht", check: "Meine drei Stichpunkte sind für mich klar getrennt." },
        { id: "b5_q2_rat", label: "Unabhängigen Rat einholen", text: "Hole dir vor dem nächsten Schritt eine neutrale Außenperspektive (z. B. Mentoring, Coaching, Beratung) – ohne sofort ein Teamgespräch zu erzwingen.", dann: "frage ich erst eine unbeteiligte Person um eine ruhige Einschätzung", check: "Ein vertrauliches Gespräch mit einer dritten Person ist angefragt." },
        { id: "b5_q2_nicht_alleine", label: "Das Gespräch nicht alleine führen", text: "Wenn ein Gespräch allein nicht sicher wirkt, führe es nicht im Zweier-Setting. Organisiere zuerst eine moderierende Person oder nutze unabhängige Beratung.", dann: "hole ich mir bewusst eine dritte Person oder Begleitung dazu, statt es allein zu klären", check: "Eine unterstützende Person oder Stelle ist kontaktiert.", safety: true },
        { id: "b5_q2_nicht_ansprechen", label: "Derzeit nicht ansprechen", text: "Das Thema bewusst erst einmal liegen zu lassen ist eine legitime Entscheidung. Schütze deine eigenen Grenzen und entscheide erst später, ob ein Schritt von außen sinnvoll ist.", dann: "halte ich mich bewusst zurück und notiere nur für mich, was ich für meinen eigenen Schutz brauche", check: "Ich habe mir keine Aussprache aufgezwungen, die sich nicht sicher anfühlt.", safety: true },
      ],
    },
    workshops: [
      { title: "Streit, aber richtig", excludedOnSafety: true },
      { title: "Wer entscheidet hier eigentlich?", excludedOnSafety: true },
    ],
    blogCategory: "konflikte-frueh-erkennen",
    platformPath: "/dashboard",
  },
  {
    key: "decision",
    title: "Entscheiden",
    headline: "Du möchtest eine Entscheidung treffen, hinter der du auch morgen noch stehen kannst.",
    intro: "Denk an die letzte wichtige Entscheidung, bei der du nicht sicher warst, was richtig ist.",
    question: "Was ist am ehesten passiert?",
    options: [
      { id: "b6_rahmen", state: "rahmen", label: "Mir fehlte eine wichtige Info oder ein Blick von außen.", mapLine: "Dir fehlte eine wichtige Information oder Einschätzung.", mirror: "Bei deiner letzten offenen Entscheidung fehlte dir eine entscheidende Information oder eine Einschätzung von außen." },
      { id: "b6_gruebeln", state: "reibung", label: "Ich habe alles mehrfach durchdacht und dann wieder vertagt.", mapLine: "Du hast die Optionen oft durchgedacht und vertagt.", mirror: "Bei deiner letzten offenen Entscheidung hast du die Optionen mehrfach durchgedacht, sie aber immer wieder vertagt." },
      { id: "b6_klar", state: "klar", label: "Ich habe ein Kriterium oder einen kleinen Test festgelegt.", mapLine: "Du hast Kriterien oder einen Test zum Entscheiden genutzt.", mirror: "Bei deiner letzten offenen Entscheidung hattest du bereits ein Kriterium oder einen kleinen Test festgelegt." },
      { id: "b6_festhalten", state: "reibung", label: "Ich bin bei meiner ersten Richtung geblieben, trotz Gegenpunkten im Kopf.", mapLine: "Du bist trotz Gegenpunkten bei deiner ersten Richtung geblieben.", mirror: "Bei deiner letzten offenen Entscheidung bist du bei deiner ersten Richtung geblieben, obwohl dir Gegenpunkte durch den Kopf gingen." },
      { id: "b6_unklar", state: "unklar", label: "Mir war unklar, welche Entscheidung überhaupt ansteht.", mapLine: "Welche Entscheidung genau ansteht, ist noch offen.", mirror: "Bei deiner letzten offenen Entscheidung war noch gar nicht klar, welche Entscheidung genau als Nächstes ansteht." },
    ],
    q1: {
      question: "Was macht das Entscheiden gerade schwierig?",
      options: [
        { id: "b6_q1_ausgang", label: "Angst vor einem schlechten Ausgang", text: "Wenn eine Entscheidung sich endgültig anfühlt, wird sie schwer – oft lässt sich aber ein umkehrbarer kleiner Test bauen.", wenn: "ich eine Entscheidung hinauszögere, weil sie sich zu groß und endgültig anfühlt" },
        { id: "b6_q1_muehe", label: "Bisher investierte Mühe", text: "Bereits gesteckte Zeit oder Geld ist ein starker Anker – entscheidend für morgen ist aber nur, was ab heute sinnvoll ist.", wenn: "ich merke, dass ich vor allem an einer Richtung hänge, weil schon viel Arbeit drin steckt" },
        { id: "b6_q1_rat", label: "Unterschiedliche Empfehlungen", text: "Widersprüchliche Tipps von außen zeigen meist nur verschiedene Prioritäten – am Ende zählt dein eigenes Kriterium.", wenn: "mich widersprüchliche Ratschläge wieder ins Drehen bringen" },
        { id: "b6_q1_daten", label: "Unklare Daten", text: "Nicht jede Unsicherheit lässt sich wegrechnen – klären lässt sich, welche eine Zahl oder Reaktion überhaupt den Unterschied macht.", wenn: "ich noch weiter recherchiere, obwohl ich gar nicht weiß, welche Info mich wirklich weiterbringt" },
        { id: "b6_q1_zustaendig", label: "Unklare Zuständigkeit", text: "Wenn unklar ist, wer entscheiden darf, bleibt die Frage oft für alle gleichzeitig liegen.", wenn: "die Entscheidung wieder zwischen mehreren Personen hängen bleibt" },
        { id: "b6_q1_alt", label: "Ich kenne keine echte Alternative", text: "Eine Ja/Nein-Frage verengt den Blick – meist gibt es mindestens einen dritten, kleineren Zwischenschritt.", wenn: "ich nur zwischen „ganz oder gar nicht“ hin und her springe" },
        { id: "b6_q1_offen", label: "Etwas anderes", text: "Auch eine grobe Skizze auf Papier hilft, das Thema aus der Dauerschleife zu holen.", wenn: "ich diese Frage wieder von vorne durchdenke" },
      ],
    },
    q2: {
      question: "Welche Information wäre ein guter Grund, die Entscheidung neu zu prüfen?",
      options: [
        { id: "b6_q2_reaktion", label: "Eine konkrete beobachtbare Reaktion", text: "Schreib zwei Optionen auf und definiere eine kleine Reaktion (z. B. Kundenantwort), ab der du deine Richtung anpasst – inklusive Stichtag.", dann: "lege ich fest, welche konkrete Reaktion von außen bis wann den Ausschlag gibt", check: "Kriterium und Stichtag stehen aufgeschrieben." },
        { id: "b6_q2_aussen", label: "Eine unabhängige Einschätzung", text: "Formuliere eine neutrale Ein-Satz-Frage ohne deinen Favoriten und hol dir genau eine unabhängige Perspektive dazu.", dann: "frage ich eine unabhängige Person, ohne meine eigene Tendenz vorwegzugeben", check: "Die Frage ist klar gestellt oder das Gespräch terminiert." },
        { id: "b6_q2_zahl", label: "Eine konkrete Zahl", text: "Leg fest, welche Zahl (Preis, Zeitaufwand, Rückmeldung) über oder unter welcher Schwelle deine Wahl ändert.", dann: "schreibe ich vor dem nächsten Schritt die eine Zahl auf, die meine Entscheidung kippen würde", check: "Eine Zahl mit Schwelle ist notiert." },
        { id: "b6_q2_option", label: "Eine andere Handlungsoption", text: "Ergänze bewusst eine dritte, kleinere Zwischenoption („Test für zwei Wochen“) und vergleiche sie anhand eines einzigen Kriteriums.", dann: "formuliere ich eine kleinere Zwischenoption als dritten Weg", check: "Neben Option A und B steht ein kleiner Testweg C." },
        { id: "b6_q2_offen", label: "Noch offen", text: "Setze dir ein festes Datum in sieben Tagen, bis zu dem du entweder das fehlende Kriterium benennst oder eine kleine Entscheidung triffst.", dann: "setze ich mir ein festes Entscheidungsdatum, statt das Thema offen weiterlaufen zu lassen", check: "Ein Termin steht im Kalender." },
      ],
    },
    workshops: [
      { title: "Jetzt haben wir schon so viel reingesteckt" },
      { title: "Tag 43" },
      { title: "Zahlen, die weh tun dürfen" },
    ],
    blogCategory: "entscheiden-und-fuehren",
    platformPath: "/dashboard",
  },
  {
    key: "resilience",
    title: "Kraft behalten",
    headline: "Du möchtest so gründen, dass dein Alltag dabei lebbar bleibt.",
    intro: "Schau auf deine letzte Arbeitswoche: Wie gut passten deine Aufgaben zu dem, was du tatsächlich an Zeit und Kraft hattest?",
    question: "Was trifft am ehesten zu?",
    options: [
      { id: "b7_unklar", state: "unklar", label: "Ich wusste nicht, was ich streichen, anders machen oder abgeben könnte.", mapLine: "Was du streichen oder abgeben könntest, ist noch offen.", mirror: "In der letzten Woche war noch offen, welche Aufgaben du streichen, anders ordnen oder abgeben könntest." },
      { id: "b7_klar", state: "klar", label: "Ich habe priorisiert und mir bewusst Luft für Erholung gelassen.", mapLine: "Du hast priorisiert und Platz für Erholung gelassen.", mirror: "In der letzten Woche hast du priorisiert und bewusst Platz für Erholung gelassen." },
      { id: "b7_reibung", state: "reibung", label: "Ich habe weitergemacht, obwohl manches hätte warten können.", mapLine: "Du machst oft weiter, obwohl manches warten könnte.", mirror: "In der letzten Woche hast du oft weitergemacht, obwohl ein Teil der Aufgaben hätte warten können." },
      { id: "b7_rahmen", state: "rahmen", label: "Es war schlicht mehr zu tun, als Zeit und Mittel hergaben.", mapLine: "Die Last war real höher als deine Zeit oder Mittel.", mirror: "In der letzten Woche waren die Anforderungen tatsächlich höher als deine Zeit oder deine praktischen Mittel." },
    ],
    q1: {
      question: "Was würde gerade am meisten entlasten?",
      options: [
        { id: "b7_q1_abgeben", label: "Eine Aufgabe abgeben", text: "Nicht alles, was wichtig ist, muss über deinen eigenen Schreibtisch laufen.", wenn: "ich wieder eine Aufgabe behalte, die eigentlich jemand anderes übernehmen könnte" },
        { id: "b7_q1_grenze", label: "Eine klare Zeitgrenze vereinbaren", text: "Ohne äußeren Abschluss zieht sich Arbeit meist so weit aus, wie es irgendwie geht.", wenn: "der Arbeitstag ausläuft, ohne dass ich bewusst Schluss mache" },
        { id: "b7_q1_engpass", label: "Unterstützung für einen konkreten Engpass", text: "Manchmal braucht es keine neue Gewohnheit, sondern kurzfristige Hilfe an genau einer Stelle.", wenn: "mich derselbe Engpass wieder mehr Kraft kostet als geplant" },
        { id: "b7_q1_entscheid", label: "Weniger offene Entscheidungen", text: "Viele halb offene Baustellen im Kopf fressen leise mehr Energie als eine abgeschlossene Aufgabe.", wenn: "sich wieder mehrere unentschiedene Themen gleichzeitig stauen" },
        { id: "b7_q1_gespraech", label: "Ein Gespräch, in dem ich nicht allein suchen muss", text: "Allein im Kopf kreisen zu lassen vergrößert die Last – Aussprechen sortiert oft schon die Hälfte.", wenn: "ich merke, dass ich ein Problem nur noch allein mit mir herumtrage" },
        { id: "b7_q1_offen", label: "Etwas anderes", text: "Auch eine kleine Entlastung in dieser Woche ist ein echter Gewinn.", wenn: "mir auffällt, dass der Druck spürbar steigt" },
      ],
    },
    q2: {
      question: "Was ist in den nächsten sieben Tagen realistisch und freiwillig umsetzbar?",
      options: [
        { id: "b7_q2_pause", label: "Eine Pause oder Terminlücke schützen", text: "Blocke diese Woche eine feste Lücke im Kalender – behandle sie genau wie einen wichtigen Kundentermin.", dann: "schütze ich einen festen freien Block im Kalender, statt ihn mit neuen Aufgaben zu füllen", check: "Der Block ist eingetragen und wirklich frei geblieben." },
        { id: "b7_q2_erwartung", label: "Eine Erwartung neu verhandeln", text: "Formuliere einen freundlichen, klaren Satz, mit dem du eine Frist oder Erwartung um zwei Tage oder einen Teilumfang anpasst.", dann: "prüfe ich zuerst, was verschoben werden darf, bevor ich „ja“ sage", check: "Eine konkrete Erwartung ist ehrlich angesprochen." },
        { id: "b7_q2_hilfe", label: "Unterstützung anfragen", text: "Teile ein Blatt in „muss diese Woche“, „kann warten“, „braucht Hilfe“ und frag für eine Sache aus Spalte 3 konkret um Unterstützung.", dann: "schreibe ich eine einzige Person an und bitte um Hilfe für einen konkreten Punkt", check: "Eine konkrete Anfrage ist raus." },
        { id: "b7_q2_streichen", label: "Eine Aufgabe bewusst streichen", text: "Wähle eine Aufgabe, deren Wegfall niemandem ernsthaft schadet, und streiche sie für diese Woche ersatzlos.", dann: "streiche ich genau diese eine Aufgabe für diese Woche von der Liste", check: "Eine Aufgabe ist gestrichen – ohne schlechtes Gewissen." },
        { id: "b7_q2_sortieren", label: "Erst in Ruhe sortieren", text: "Nimm dir zehn Minuten ohne Bildschirm und ordne alle offenen Punkte nur in drei Spalten: muss / kann warten / Hilfe.", dann: "halte ich zehn Minuten inne und sortiere erst, was diese Woche wirklich zählt", check: "Meine Liste hat höchstens drei „Muss“-Punkte." },
      ],
    },
    workshops: [{ title: "Alle wollen was, ich entscheide trotzdem" }],
    blogCategory: "du-und-das-gruenden",
    platformPath: "/me/profile",
  },
  {
    key: "leadership",
    title: "Verantwortung abgeben",
    headline: "Du möchtest Verantwortung teilen, ohne sie einfach nur umzubenennen.",
    intro: "Denk an die letzte Aufgabe, die zwischen dir und einer anderen Person übergeben wurde.",
    question: "Was ist dabei tatsächlich passiert?",
    options: [
      { id: "b8_reibung", state: "reibung", label: "Die Aufgabe kam zurück, oder ich habe eng nachkontrolliert.", mapLine: "Abgegebene Aufgaben landen oft wieder bei dir.", mirror: "Bei der letzten Aufgabenübergabe ist die Aufgabe wieder bei dir gelandet oder du hast eng nachkontrolliert." },
      { id: "b8_rahmen", state: "rahmen", label: "Der anderen Person fehlten Wissen, Zeit, Zugang oder Befugnis.", mapLine: "Der anderen Person fehlten Mittel, Wissen oder Befugnis.", mirror: "Bei der letzten Aufgabenübergabe fehlten der anderen Person Wissen, Zeit, Zugang oder die Befugnis." },
      { id: "b8_klar", state: "klar", label: "Wir haben Ergebnis, Verantwortung und Spielraum konkret geklärt.", mapLine: "Ergebnis, Spielraum und Rückfragen waren klar geklärt.", mirror: "Bei der letzten Aufgabenübergabe habt ihr Ergebnis, Spielraum und Rückfragen bereits geklärt." },
      { id: "b8_unklar", state: "unklar", label: "Uns war unklar, wer das Ergebnis eigentlich verantwortet.", mapLine: "Wer das Ergebnis trägt, ist noch offen.", mirror: "Bei der letzten Aufgabenübergabe war noch nicht klar, wer die Verantwortung für das Ergebnis trägt." },
    ],
    q1: {
      question: "Woran hängt die Übergabe konkret?",
      options: [
        { id: "b8_q1_kontrolle", label: "Ich möchte Kontrolle oder Qualität behalten", text: "Qualität schützen ist nachvollziehbar – wenn man es über das Wie statt über das Ergebnis tut, übernimmt niemand wirklich.", wenn: "ich den Impuls habe, selbst wieder einzugreifen, statt nur nach dem Ergebnis zu schauen" },
        { id: "b8_q1_erlaubnis", label: "Die andere Person muss zu oft um Erlaubnis bitten", text: "Häufiges Rückfragen liegt selten an mangelnder Initiative, sondern an fehlendem grünem Licht für kleine Entscheidungen.", wenn: "die andere Person wieder bei einem Detail nachfragt, das sie selbst lösen könnte" },
        { id: "b8_q1_kriterien", label: "Wir haben keine gemeinsamen Kriterien", text: "Solange „fertig“ und „gut“ für euch beide Verschiedenes bedeuten, sind Nachschleifen vorprogrammiert.", wenn: "ich merke, dass wir erst im Nachhinein merken, was genau „fertig“ eigentlich hieß" },
        { id: "b8_q1_ressourcen", label: "Notwendige Ressourcen fehlen", text: "Delegation ohne Zeit, Zugang oder Werkzeug erzeugt Frust auf beiden Seiten.", wenn: "mir auffällt, dass der Person Zeit, Zugang oder Info für die Aufgabe fehlt" },
        { id: "b8_q1_vertrauen", label: "Wir müssen erst Vertrauen aufbauen", text: "Vertrauen wächst nicht durch Warten, sondern durch eine kleine, überschaubare Aufgabe mit klarem Rückmeldepunkt.", wenn: "ich unsicher bin, ob ich die Aufgabe wirklich schon aus der Hand geben kann" },
        { id: "b8_q1_offen", label: "Etwas anderes", text: "Schon eine einzelne sauber geklärte Übergabe verändert spürbar, wie leicht es beim nächsten Mal wird.", wenn: "wir beim nächsten Mal wieder an derselben Übergabe hängen" },
      ],
    },
    q2: {
      question: "Welche kleine Übergabe ließe sich als Nächstes testen?",
      options: [
        { id: "b8_q2_auftrag", label: "Ein klar umrissener Auftrag", text: "Nimm eine wiederkehrende Aufgabe und halte schriftlich fest: gewünschtes Ergebnis, Frist und zwei Kriterien für „fertig“ – den Weg lässt du offen.", dann: "halte ich nur Ergebnis und Frist fest und lasse den Weg bewusst offen", check: "Ergebnis und „fertig“-Kriterien stehen schriftlich für beide." },
        { id: "b8_q2_spielraum", label: "Ein schriftlich abgesprochener Entscheidungsspielraum", text: "Definiert eine einfache Grenze: „Bis X entscheidest du allein, ab Y sprechen wir kurz vorher.“ Plus ein Datum für den Rückblick.", dann: "vereinbare ich eine klare Grenze, bis zu der die andere Person selbst entscheidet", check: "Die Grenze ist in einem Satz schriftlich festgehalten." },
        { id: "b8_q2_check", label: "Eine Einführung mit festem Rückmeldepunkt", text: "Plant statt spontaner Zwischenfragen genau einen kurzen Zwischen-Check nach der ersten Hälfte der Zeit ein.", dann: "verabrede ich genau einen Zwischen-Check statt laufendem Nachfragen", check: "Der eine Zwischen-Check steht im Kalender." },
        { id: "b8_q2_ressource", label: "Erst die fehlende Ressource besorgen", text: "Streich oder gib zuerst das frei, was fehlt (Zugang, Budget, Einführung, Zeit), bevor du die Verantwortung endgültig übergibst.", dann: "besorge ich erst den fehlenden Zugang oder die Zeit, bevor ich loslasse", check: "Die fehlende Voraussetzung ist klar geklärt." },
        { id: "b8_q2_keine", label: "Gerade keine Übergabe", text: "Bewusst selbst zu behalten, wofür gerade weder Kapazität noch Basis da sind, ist ehrlicher als halb zu übergeben.", dann: "behalte ich diese Aufgabe bewusst noch bei mir und plane eine kleine Übergabe erst später", check: "Die Entscheidung „jetzt nicht abgeben“ ist für beide klar." },
      ],
    },
    workshops: [
      { title: "Von Co-Foundern zu Chefs" },
      { title: "Gebraucht werden fühlt sich verdammt gut an" },
    ],
    blogCategory: "entscheiden-und-fuehren",
    platformPath: "/dashboard",
  },
];
