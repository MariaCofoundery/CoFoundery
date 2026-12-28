// Startseite fuer Besucher ohne Konto (Neufassung "Universum", Entwurf vom 24.11.2026).
//
// Aufbau: Scrollreise (Kopfbereich) -> Bruecke -> "Wo stehst du gerade?" -> Find und Align ->
// Founder Setup -> Marias Wort -> Netzwerk (Connect, Advisor) -> Ergebnisse -> Fragen -> Schluss.
//
// Bewusst NICHT enthalten:
//   - Stimmen oder Zitate anderer ("Was andere sagen"): Es gibt noch keine echten, freigegebenen. Marias
//     Wort ist ihre eigene Aussage und kein Zitat.
//   - Zahlen, Erfolgsquoten, Versprechen. Die Beispiele (Anna und Ben, Mara, Jonas ...) sind erfunden. Das
//     sichtbare Etikett heisst nur "Beispiel" (Wunsch von Maria, 24.11.2026); die Beschriftungen fuer
//     Vorlesehilfen (windowLabel) sagen weiterhin "erfunden".
//   - Scores, Typen, Ranglisten. Wo die Seite sie verneint, steht der Satz in HOMEPAGE_ALLOWED_CLAIMS,
//     damit der Test ihn genau dort zulaesst und sonst nirgends.
//
// "Im Moment kostenlos" ist eine Angabe von Maria (24.11.2026), nicht von der Beratung geprueft.

import { psychologyPage } from "@/data/psychologyPage";

const FAQ_NO_SCORE_DE = "Nein. Es gibt keine Punkte, keine Typen und keine Rangliste. Du bekommst Fragen für euer Gespräch.";
const FAQ_NO_SCORE_EN = "No. There are no points, no types and no ranking. You get questions for your conversation.";
const FIND_NOTE_DE = "Es gibt keine Rangfolge nach Passung und keinen Score.";
const FIND_NOTE_EN = "There is no ranking by fit and no score.";
const PRICE_DE = "Im Moment ist Made2Found kostenlos.";
const PRICE_EN = "Right now, Made2Found is free.";

/** Der Preissatz, einmal definiert, damit alle oeffentlichen Seiten dasselbe sagen. */
export const FREE_NOW: { de: string; en: string } = { de: PRICE_DE, en: PRICE_EN };

/** Genau diese Saetze duerfen Woerter wie "Score" oder "kostenlos" enthalten (siehe Test). */
export const HOMEPAGE_ALLOWED_CLAIMS = {
  de: [FAQ_NO_SCORE_DE, FIND_NOTE_DE, PRICE_DE],
  en: [FAQ_NO_SCORE_EN, FIND_NOTE_EN, PRICE_EN],
} as const;

export type HomepagePerson = { name: string; letter: string; tone: "violet" | "blue" | "teal" | "amber"; seeks: string; chips: string[] };

const de = {
  // Rahmen und Navigation
  skip: "Zum Inhalt", menu: "Menü", close: "Menü schließen", navigation: "Hauptnavigation",
  login: "Login", start: "Jetzt starten",
  navSo: "So funktioniert es", navAreas: "Find, Align, Connect",
  accessRequest: "Zugang anfragen",
  example: "Beispiel",

  // Neue Startseite (Signature, 27.12.2026): Buehne, Reise in vier Kapiteln, Werkzeug, Tueren, Maria,
  // Workshops (nur, wenn die Workshop-Seite offen ist), Abschluss mit Zugang. Find/Align im Detail, Founder
  // Setup, Ergebnisse und Fragen stehen seitdem auf /fuer-gruendende.
  home: {
    lede: "Für Gründende und ihre Teams",
    sub: "Am Anfang versteht ihr euch blind. Schwierig wird’s meistens erst, wenn es um Anteile, Zeit und das letzte Wort geht.",
    subMark: "Redet darüber, solange es noch leicht ist.",
    how: "So funktioniert es",
    trust: "Keine Noten, keine Typen · Du entscheidest, was du teilst",
    cue: "Scroll weiter, die Reise beginnt",
    journeyLabel: "So funktioniert es",
    railLabel: "Kapitel der Reise",
    chapters: [
      { label: "Find", rail: "Find", title: "Mitgründer:innen", accent: "finden.", text: "Du erzählst, was du suchst und was du mitbringst. Und aus vielen Menschen werden ein paar, mit denen sich ein Gespräch wirklich lohnt." },
      { label: "Align", rail: "Align", title: "Verstehen, wie", accent: "ihr arbeitet.", text: "Wo tickt ihr ähnlich, wo ganz anders? Ihr seht es einfach, ohne Noten und ohne Urteil." },
      { label: "Founder Setup", rail: "Setup", title: "Vom Gespräch zur", accent: "Vereinbarung.", text: "Wer macht was, wie viel Zeit steckt jede:r rein, wie regelt ihr Geld und Entscheidungen? Ihr schreibt es auf, und alle sagen Ja dazu." },
      { label: "Connect", rail: "Connect", title: "Das Netzwerk", accent: "um euer Team.", text: "Frag Leute, die das alles schon mal durchgemacht haben. Hilf selbst, wo du kannst. Und sag Danke, wenn dir jemand weitergeholfen hat." },
    ],
    // Band "Kommt dir das bekannt vor?": die Saetze von der Workshop-Seite (von Maria abgenommen), hier auf
    // ihren Wunsch auch auf der Startseite (27.12.2026). Der Satz danach ohne den Workshop-Hinweis.
    band: {
      label: "Kommt dir das bekannt vor?",
      items: [...psychologyPage.quotes.items] as string[],
      after: "Das ist kein Charakterfehler. Dahinter stecken Muster, die die Psychologie gut kennt, und mit denen man arbeiten kann.",
    },
    tool: {
      label: "Das Werkzeug",
      title: "Das Gespräch, vor dem sich",
      accent: "viele drücken.",
      text: "Die meisten Teams reden erst, wenn es schon knirscht. Dann geht es nicht mehr um die Sache, sondern darum, wer recht hat. Hier seht ihr eure Unterschiede vorher, mit Fragen statt Noten. Und jede Person entscheidet selbst, was sie teilt.",
      windowLabel: "Beispielansicht mit erfundenen Namen: Wie Lea und Tim arbeiten",
      url: "made2found.de/teams/lea-und-tim",
      side: ["Überblick", "Wie ihr arbeitet", "Euer Vorhaben", "Founder Setup", "Rollen"],
      pane: "Wie ihr arbeitet",
      meta: "Lea und Tim · beide haben ihr Profil freigegeben",
      alike: { t: "Hier tickt ihr ähnlich", p: "Ihr übernehmt beide gern Verantwortung für das Ganze und sagt früh, wenn etwas hakt." },
      differ: { t: "Hier tickt ihr verschieden", p: "Lea entscheidet lieber schnell und korrigiert unterwegs. Tim will erst gründlich prüfen." },
      askLabel: "Fragt euch:",
      ask: "Wer entscheidet, wenn ihr euch nicht einig seid, und bis wann?",
      hand: "Habt ihr darüber gesprochen? Haltet fest, worauf ihr euch einigt.",
      handCta: "Ins Founder Setup übernehmen →",
      note: "Beispielansicht mit erfundenen Namen",
    },
    doors: {
      label: "Einstiege",
      title: "Wo stehst du",
      accent: "gerade?",
      text: "Such dir aus, was zu dir passt. Hinter jedem Weg steht alles, was du wissen willst.",
      items: [
        { name: "Für Gründende", title: "Erst reden. Dann gründen.", text: "Mitgründer:innen finden, verstehen, wie ihr arbeitet, und festhalten, worauf ihr euch einigt.", href: "/fuer-gruendende" },
        { name: "Workshops", title: "Die Psychologie des Gründens.", text: "Für Teams, Programme und Hochschulen, online oder bei euch vor Ort. Mit Übungen statt Folien.", href: "/psychologie-des-gruendens", workshops: true },
        { name: "Für Programme", title: "Begleite Gründungsteams. Auf Augenhöhe.", text: "Für Accelerators, Inkubatoren und Mentor:innen. Ihr seht genau das, was die Teams euch freigeben.", href: "/fuer-programme" },
        { name: "Für Fachleute", title: "Dein Wissen. Für Teams, die vorbereitet kommen.", text: "Für Fachleute aus Finanzen, Recht, Vertrieb, Führung und Teamarbeit. Kuratiert und fair vorgeschlagen, ohne Sterne.", href: "/fuer-fachleute" },
        { name: "Netzwerk", title: "Du siehst ein Problem? Mach es sichtbar.", text: "Teil, was du suchst, was du kannst oder wo es gerade hakt. Und finde Leute, die helfen.", href: "/netzwerk" },
      ] as Array<{ name: string; title: string; text: string; href: string; workshops?: true }>,
    },
    maria: {
      label: "Von wem das kommt",
      name: "Maria Schulz",
      role: "Wirtschaftspsychologin, Coachin und Gründerin von Made2Found",
      caption: "Maria Schulz, Gründerin",
      photoAlt: "Maria Schulz, Gründerin von Made2Found",
      more: "Mehr über Maria",
    },
    workshops: {
      title: "Die Psychologie",
      accent: "des Gründens.",
      text: "Workshops für Gründungsteams und ganze Kohorten. Ihr geht mit konkreten Absprachen raus, nicht nur mit einem guten Gefühl.",
      stripLabel: "Workshop-Themen",
      prev: "Vorheriger Workshop",
      next: "Nächster Workshop",
      formats: "Impuls · Workshop · Begleitung",
      view: "Ansehen →",
      steps: [
        { t: "Anfragen", p: "Zwei Minuten, ohne Konto. Ein Thema müsst ihr noch nicht wissen." },
        { t: "Vorgespräch", p: "20 Minuten mit Maria. Danach wisst ihr, welches Format passt und was es kostet." },
        { t: "Workshop", p: "Online oder vor Ort, mit Übungen statt Folien." },
      ],
      cta: "Workshop anfragen",
      all: "Alle Themen ansehen",
    },
    final: {
      text: "Das erste ehrliche Gespräch ist oft das schwerste. Fang allein an oder lad dein Team ein, du entscheidest, was du teilst.",
    },
  },
  // Seite /fuer-gruendende (Signature, 27.12.2026). Find, Align, Founder Setup, Ergebnisse und Fragen kommen
  // aus den Abschnitten weiter unten (overview, setup, net.connect, outcomes, faq).
  founders: {
    crumb: "Für Gründende",
    headline: ["Von der Suche", "bis zur Gründung."],
    sub: "Ihr habt die Idee, die Energie und einander. Was oft fehlt, ist das eine ehrliche Gespräch über Rollen, Geld und Zeit. Hier könnt ihr es führen, Schritt für Schritt und auf Augenhöhe.",
    areasCta: "Die Bereiche ansehen",
    code: "Zugang mit Code.",
    areasTitle: "Vier Bereiche.",
    areasAccent: "Jeder für sich.",
    areasText: "Fang da an, wo du gerade stehst. Erst mal allein mit deinem Profil oder gleich zusammen mit deinem Team.",
    findTitle: "Mitgründer:innen",
    findAccent: "finden.",
    alignTitle: "Verstehen, wie",
    alignAccent: "ihr arbeitet.",
    askLabel: "Fragt euch:",
    findExample: "Beispiel mit erfundenen Profilen",
    alignExample: "Beispiel mit erfundenen Namen",
    connectExample: "Beispiel mit erfundenen Einträgen",
    setupTitle: "Worüber ihr sprecht,",
    setupAccent: "bevor es krachen geht.",
    setupIntro: "Was nicht aufgeschrieben ist, erinnert später jede:r ein bisschen anders. Deshalb haltet ihr hier fest, worauf ihr euch geeinigt habt, und alle sagen Ja dazu. Tipp einfach mal ein Thema an.",
    setupCount: "Insgesamt gibt es 20 Themen.",
    setupLabel: "Themen im Founder Setup",
    connectTitle: "Das Netzwerk",
    connectAccent: "um euer Team.",
    connectText: "Frag Leute, die das alles schon mal durchgemacht haben. Hilf selbst, wo du kannst. Und sag Danke, wenn dir jemand weitergeholfen hat.",
    connectMore: "Mehr über Connect",
    outcomesTitle: "Das habt ihr am Ende",
    outcomesAccent: "in der Hand.",
    numbers: ["eins", "zwei", "drei"],
    faqTitle: "Häufige",
    faqAccent: "Fragen.",
    seoTitle: "Für Gründende: finden, verstehen, festhalten | Made2Found",
    seoDescription: "Mitgründer:innen finden, verstehen, wie ihr arbeitet, und Rollen, Zeit, Geld und Entscheidungen festhalten. Ohne Noten, ohne Typen, jede Freigabe für sich.",
  },

  // Scrollreise
  journey: {
    ariaLabel: "Worum es bei Made2Found geht",
    headline: ["Erst reden.", "Dann gründen."],
    sub: "Finden. Verstehen. Festhalten. Die Plattform für alle, die gemeinsam gründen.",
    scroll: "Weiter scrollen",
    dotsLabel: "Kapitel",
    dots: ["Start", "Find", "Align", "Founder Setup", "Connect", "Advisor"],
    chapters: [
      { label: "Find", ghost: "Find", title: "Mitgründer:innen finden.", text: "Du sagst, was du suchst und mitbringst. Aus vielen Menschen werden wenige, mit denen ein Gespräch Sinn ergibt." },
      { label: "Align", ghost: "Align", title: "Verstehen, wie ihr arbeitet.", text: "Wie arbeitest du? Wo tickt ihr ähnlich, wo verschieden? Ähnlichkeiten und Unterschiede, ohne Note und ohne Urteil." },
      { label: "Founder Setup", ghost: "Setup", title: "Vom Gespräch zur Vereinbarung.", text: "Rollen, Zeit, Geld, Entscheidungen: aufgeschrieben und von allen bestätigt." },
      { label: "Connect", ghost: "Connect", title: "Das Netzwerk der Gründerszene.", text: "Frag Leute, die es schon einmal gemacht haben. Biete selbst Support an. Kontakte knüpfen, helfen, danken." },
      { label: "Advisor und Accelerator", ghost: "Advisor", title: "Begleitung, wenn ihr sie wollt.", text: "Mentoring, Programme und Erfahrung von Menschen, die Teams weiterbringen. Sie sehen nur, was ihr freigebt." },
    ],
  },

  // Bruecke
  bridge: {
    label: "Worum es uns geht",
    lines: ["Das Gute verstärken.", "Herausforderndes angehen."],
    paragraphs: [
      "Du kennst das vielleicht: Du arbeitest mit den richtigen Menschen und plötzlich läuft es. Man beflügelt sich gegenseitig und jede:r bringt ein, was er oder sie am besten kann.",
      "Das ist kein Zufall. Es passiert, wenn man auf das schaut, was gut läuft, seine Stärken kennt und sie gezielt einsetzt.",
      "Dabei helfen wir euch. Und bei dem, was schwierig ist, auch.",
    ],
  },

  // Tueren
  doors: {
    title: "Wo stehst du gerade?",
    items: [
      { icon: "find", kicker: "Find", title: "Ich suche Mitgründer:innen", text: "Profil anlegen, Menschen entdecken, ins Gespräch kommen.", cta: "Los geht’s →", href: "/start" },
      { icon: "team", kicker: "Align und Founder Setup", title: "Wir sind schon ein Team", text: "Versteht, wie ihr arbeitet, und haltet fest, worauf ihr euch einigt.", cta: "Als Team starten →", href: "/start" },
      { icon: "net", kicker: "Connect und Begleitung", title: "Ich begleite Gründende oder habe etwas anzubieten", text: "Mach sichtbar, was du kannst und was du brauchst.", cta: "Zum Netzwerk →", href: "#netzwerk" },
    ],
  },

  // Find und Align
  overview: {
    label: "Das Ganze auf einen Blick",
    title: "Von der Suche bis zur gemeinsamen Gründung.",
    sub: "Über die Dinge sprechen, über die man sonst nicht spricht. Ehrlich, wertschätzend, auf Augenhöhe. Du nutzt jeden Bereich einzeln, und jede Freigabe gilt für sich.",
    find: {
      label: "Find",
      title: "Mitgründer:innen finden.",
      text: "Du erzählst, was du suchst und was du mitbringst. Dein Profil sehen andere nur, wenn du das willst.",
      bullets: ["Dein Profil: was du kannst, was du dir wünschst und wo du hinwillst", "Menschen entdecken, mit denen sich ein Gespräch lohnt", "Du entscheidest, wer dich sehen darf"],
      windowLabel: "Beispiel der Seite Menschen finden mit erfundenen Profilen",
      bar: "Find", barPage: "Entdecken",
      bannerKicker: "FIND", bannerTitle: "Menschen finden", bannerText: "Nicht der perfekte Match, sondern Menschen, mit denen sich ein Gespräch lohnen könnte.",
      tabs: ["Für dich", "Suchen & filtern", "Gemerkte"],
      note: FIND_NOTE_DE,
      people: [
        { name: "Mara", letter: "M", tone: "violet", seeks: "sucht Technik für ihr Vorhaben", chips: ["Produkt", "Vertrieb", "Bildung"] },
        { name: "Jonas", letter: "J", tone: "blue", seeks: "sucht Produkt und Vertrieb", chips: ["Technik", "Daten", "Gesundheit"] },
        { name: "Lea", letter: "L", tone: "teal", seeks: "sucht jemanden für das Geschäftliche", chips: ["Design", "Marke", "Nachhaltigkeit"] },
        { name: "Tarek", letter: "T", tone: "amber", seeks: "sucht Technik für sein Vorhaben", chips: ["Finanzen", "Operations", "Logistik"] },
      ] as HomepagePerson[],
    },
    align: {
      label: "Align",
      title: "Verstehen, wie ihr arbeitet.",
      text: "Erst schaust du auf dich, dann aufs Team: Wo tickt ihr ähnlich, und wo arbeitet ihr ganz unterschiedlich?",
      bullets: ["Deine Stärken, deine Arbeitsweise und was dir wichtig ist, auf einen Blick", "Wo ihr euch ähnelt und wo nicht", "Dazu eine Frage für euer Gespräch, ohne Noten und ohne Urteil"],
      windowLabel: "Beispiel der Align-Übersicht mit einem Vergleich von Anna und Ben",
      bar: "Align", barPage: "Wir",
      heroKicker: "ALIGN", heroTitle: "Wer ihr seid und wie ihr zusammenarbeitet",
      names: ["Anna", "Ben"],
      rows: [
        { label: "Entscheiden", a: "Erst Daten sammeln, dann entscheiden.", b: "Schnell etwas ausprobieren und nachjustieren." },
        { label: "Zeit", a: "Vollzeit, ab sofort.", b: "Erst neben dem Job, später Vollzeit." },
      ],
      both: { label: "Wofür ihr brennt", tag: "Gemeinsam", text: "Ein Produkt, das im Alltag wirklich genutzt wird." },
      askTitle: "Eine Frage für euer Gespräch",
      ask: "Ab wann reicht euch die Datenlage, und was soll Ben bis dahin ausprobieren dürfen?",
    },
  },

  // Founder Setup
  setup: {
    label: "Founder Setup",
    title: "Worüber ihr sprecht, bevor es krachen geht.",
    intro: "Hier haltet ihr fest, worauf ihr euch geeinigt habt. Eine Auswahl der Themen. Tippe eines an.",
    note: "Beispielfragen zur Orientierung, keine Rechtsberatung.",
    more: "und weitere Themen",
    topics: [
      { t: "Vision und Ziele", q: "Wo wollt ihr in drei Jahren stehen, und woran würdet ihr es merken?" },
      { t: "Rollen", q: "Wer ist wofür verantwortlich, und wissen das alle gleich?" },
      { t: "Entscheidungsrechte", q: "Wer hat das letzte Wort, wenn ihr euch nicht einig seid?" },
      { t: "Zeiteinsatz", q: "Was meinst du mit Vollzeit, in Stunden pro Woche?" },
      { t: "Anteile", q: "Wer bekommt wie viele Anteile, und warum?" },
      { t: "Ausstieg", q: "Was passiert, wenn einer von uns aufhört?" },
      { t: "Investoren", q: "Wie viel Verwässerung ist für euch in Ordnung?" },
    ],
  },

  // Marias Wort
  founder: {
    label: "Warum es Made2Found gibt",
    title: "„Gemeinsam schaffen wir das meiste.“",
    paragraphs: [
      "Ich habe keine Lust mehr auf das ewige „alles ist schlecht“. Ich will anpacken, etwas aufbauen und dass wir uns wieder mehr gegenseitig unterstützen.",
      "Viele Startups scheitern an Konflikten im Gründungsteam, aber wenn man vorher die richtigen Gespräche führt und eine stabile Basis aufbaut, kann man sich als junges Unternehmen vor solchen Brüchen schützen.",
      "Und für viele Probleme gibt es irgendwo jemanden, der eine Lösung hat oder sie finden kann. Man muss das Problem nur sichtbar machen. Dafür baue ich Made2Found.",
    ],
    sig: "Maria",
    photoAlt: "Maria, Made2Found",
    more: "Mehr über Maria →",
  },

  // Netzwerk
  net: {
    label: "Und darüber hinaus",
    title: "Das Netzwerk um euer Team.",
    sub: "Connect und Begleitung sind eigene Bereiche. Du nutzt sie unabhängig von Find, Align und dem Founder Setup.",
    connect: {
      label: "Connect",
      title: "Du siehst ein Problem? Mach es sichtbar.",
      text: "Jemand anderes findet vielleicht die Lösung. Und wenn du etwas kannst oder anzubieten hast, zeig es.",
      bullets: ["Menschen, Teams und Projekte finden", "Kontakte knüpfen, helfen, danken", "Chancen und Herausforderungen teilen"],
      more: "Mehr zu Connect →", moreHref: "/netzwerk",
      windowLabel: "Beispiel der Seite Connect mit erfundenen Einträgen",
      bar: "Connect", barPage: "Entdecken", view: "Ansehen →",
      rows: [
        { kind: "Gesuch", tone: "seek", title: "Erfahrung mit Förderanträgen", meta: "Förderung · Berlin" },
        { kind: "Angebot", tone: "offer", title: "Feedback zu Pitch-Decks", meta: "Pitch · Remote" },
        { kind: "Problem", tone: "problem", title: "Förderanträge kosten uns zu viel Zeit", meta: "Förderung · Deutschlandweit" },
        { kind: "Angebot", tone: "offer", title: "Einführung in Social Ads", meta: "Marketing · Leipzig" },
      ],
    },
    advisor: {
      label: "Advisor und Accelerator",
      title: "Begleitung, wenn ihr sie wollt.",
      text: "Erfahrung von Menschen, die Teams weiterbringen. Sie sehen nur, was ihr freigebt.",
      bullets: ["Expert:innen und Mentoring", "Programme und individuelle Begleitung", "Teams entwickeln und stärken"],
      more: "Mehr für Advisor und Accelerator →", moreHref: "/fuer-programme",
      windowLabel: "Beispiel der Freigaben für eine Begleitung",
      bar: "Team", barPage: "Freigaben",
      shareTitle: "Wer darf was sehen?", shareSub: "Jede Freigabe gilt für sich und lässt sich zurücknehmen.",
      shares: [
        { label: "Arbeitsprofil", who: "für Advisor Lena", on: true },
        { label: "Teambericht", who: "für Advisor Lena", on: true },
        { label: "Founder Setup", who: "nicht geteilt", on: false },
      ],
    },
  },

  // Ergebnisse
  outcomes: {
    title: "Das habt ihr am Ende in der Hand",
    items: [
      { icon: "person", title: "Du weißt, wie du tickst", text: "Du siehst auf einen Blick, wie du arbeitest, was du kannst und wo du hinwillst." },
      { icon: "talk", title: "Das Gespräch, vor dem sich viele drücken", text: "Ihr seht, wo ihr verschieden tickt, bevor es Ärger gibt. Und statt Noten bekommt ihr Fragen, über die ihr reden könnt." },
      { icon: "doc", title: "Schwarz auf weiß", text: "Rollen, Zeit, Geld und Entscheidungen stehen aufgeschrieben da, und alle haben Ja gesagt." },
    ],
  },

  // Haeufige Fragen
  faq: {
    title: "Häufige Fragen",
    items: [
      { q: "Muss ich schon ein Team haben?", a: "Nein. Du kannst allein starten, zum Beispiel mit deinem Profil in Find oder deinem Arbeitsprofil in Align. Team und Gespräche kommen dazu, wenn du so weit bist." },
      { q: "Wer sieht meine Antworten?", a: "Erst einmal nur du. Was andere sehen, gibst du für jeden Teil selbst frei. Jede Freigabe gilt für sich und lässt sich zurücknehmen." },
      { q: "Bekomme ich eine Punktzahl oder einen Typ?", a: FAQ_NO_SCORE_DE },
      { q: "Wie lange dauert der Start?", a: "Der Start dauert nur ein paar Minuten." },
      { q: "Was kostet es?", a: PRICE_DE },
      { q: "Wie bekomme ich Zugang?", a: "Made2Found ist in der geschlossenen Beta. Hast du einen Zugangscode, geht es direkt los. Sonst frag ihn bei uns an." },
      { q: "Kann ich mein Konto wieder löschen?", a: "Ja, du kannst dein Konto jederzeit löschen." },
    ],
  },

  // Schluss und Zugang
  closing: {
    title: ["Reden kostet ein paar Minuten.", "Nicht reden kann teuer werden."],
    accessTitle: "Zugang zur Beta",
    accessText: "Made2Found ist in der geschlossenen Beta. Wir nehmen Gründende Schritt für Schritt persönlich auf. Hast du einen Zugangscode? Dann geht es direkt los. Sonst schreib uns kurz, wer du bist und was du vorhast:",
    accessCta: "Zugang per E-Mail anfragen",
  },

  // Fuss und Metadaten
  footer: "Menschen, Fähigkeiten und Vorhaben zusammenbringen.", legal: "Impressum", privacy: "Datenschutz", stance: "Unsere Haltung", forAdvisors: "Für Advisor", network: "Netzwerk", phone: "Aufs Handy (PDF)",
  seoTitle: "Made2Found – Erst reden. Dann gründen.",
  seoDescription: "Finde raus, wie du arbeitest, seht, wo ihr verschieden tickt, und haltet Rollen, Zeit, Geld und Entscheidungen fest. Made2Found für Mitgründer:innen, in der geschlossenen Beta.",
};

const en: typeof de = {
  skip: "Skip to content", menu: "Menu", close: "Close menu", navigation: "Main navigation",
  login: "Log in", start: "Get started",
  navSo: "How it works", navAreas: "Find, Align, Connect",
  accessRequest: "Request access",
  example: "Example",

  home: {
    lede: "For founders and their teams",
    sub: "At the start, you understand each other without words. It usually only gets hard when it comes to equity, time and who has the final say.",
    subMark: "Talk about it while it’s still easy.",
    how: "How it works",
    trust: "No grades, no types · You decide what you share",
    cue: "Keep scrolling, the journey begins",
    journeyLabel: "How it works",
    railLabel: "Chapters of the journey",
    chapters: [
      { label: "Find", rail: "Find", title: "Find your", accent: "co-founders.", text: "You share what you’re looking for and what you bring. And out of many people, a few remain who are really worth talking to." },
      { label: "Align", rail: "Align", title: "Understand how", accent: "you work.", text: "Where do you tick alike, and where completely differently? You simply see it, without grades and without verdicts." },
      { label: "Founder Setup", rail: "Setup", title: "From conversation", accent: "to agreement.", text: "Who does what, how much time does everyone put in, how do you handle money and decisions? You write it down, and everyone says yes to it." },
      { label: "Connect", rail: "Connect", title: "The network", accent: "around your team.", text: "Ask people who have been through all of it before. Help where you can. And say thanks when someone has helped you along." },
    ],
    band: {
      label: "Sound familiar?",
      items: ["“Everyone nods. One person messages me afterwards.”", "“I thought you liked doing that.”", "“The call I’ve been putting off for three weeks.”", "“The launch is over. Why do I feel so empty?”"],
      after: "That’s not a character flaw. Behind it are patterns psychology knows well, and you can work with them.",
    },
    tool: {
      label: "The tool",
      title: "The conversation",
      accent: "many people avoid.",
      text: "Most teams only talk once things start to grind. By then it’s no longer about the work, but about who’s right. Here you see your differences beforehand, with questions instead of grades. And every person decides for themselves what they share.",
      windowLabel: "Example view with made-up names: how Lea and Tim work",
      url: "made2found.de/teams/lea-und-tim",
      side: ["Overview", "How you work", "Your venture", "Founder Setup", "Roles"],
      pane: "How you work",
      meta: "Lea and Tim · both have shared their profile",
      alike: { t: "Where you tick alike", p: "You both like taking responsibility for the whole and speak up early when something is off." },
      differ: { t: "Where you tick differently", p: "Lea prefers to decide quickly and correct along the way. Tim wants to check thoroughly first." },
      askLabel: "Ask each other:",
      ask: "Who decides when you disagree, and by when?",
      hand: "Have you talked about it? Write down what you agree on.",
      handCta: "Take it into Founder Setup →",
      note: "Example view with made-up names",
    },
    doors: {
      label: "Ways in",
      title: "Where are you",
      accent: "right now?",
      text: "Pick what fits you. Behind each path is everything you want to know.",
      items: [
        { name: "For founders", title: "Talk first. Then found.", text: "Find co-founders, understand how you work, and write down what you agree on.", href: "/fuer-gruendende" },
        { name: "Workshops", title: "The psychology of founding.", text: "For teams, programs and universities, online or at your place. With exercises instead of slides.", href: "/psychologie-des-gruendens", workshops: true },
        { name: "For programs", title: "Support founding teams. As equals.", text: "For accelerators, incubators and mentors. You see exactly what the teams share with you.", href: "/fuer-programme" },
        { name: "For experts", title: "Your expertise. For teams who come prepared.", text: "For experts in finance, law, sales, leadership and teamwork. Curated and suggested fairly, with no stars.", href: "/fuer-fachleute" },
        { name: "Network", title: "See a problem? Make it visible.", text: "Share what you’re looking for, what you can do or where you’re stuck. And find people who help.", href: "/netzwerk" },
      ],
    },
    maria: {
      label: "Who is behind this",
      name: "Maria Schulz",
      role: "Business psychologist, coach and founder of Made2Found",
      caption: "Maria Schulz, founder",
      photoAlt: "Maria Schulz, founder of Made2Found",
      more: "More about Maria",
    },
    workshops: {
      title: "The psychology",
      accent: "of founding.",
      text: "Workshops for founding teams and whole cohorts. You leave with concrete agreements, not just a good feeling. Our workshops are held in German.",
      stripLabel: "Workshop topics",
      prev: "Previous workshop",
      next: "Next workshop",
      formats: "Impulse · Workshop · Coaching",
      view: "View →",
      steps: [
        { t: "Ask", p: "Two minutes, no account needed. You don’t need to know the topic yet." },
        { t: "First call", p: "20 minutes with Maria. Afterwards you know which format fits and what it costs." },
        { t: "Workshop", p: "Online or on site, with exercises instead of slides." },
      ],
      cta: "Request a workshop",
      all: "See all topics",
    },
    final: {
      text: "The first honest conversation is often the hardest. Start on your own or invite your team, you decide what you share.",
    },
  },
  founders: {
    crumb: "For founders",
    headline: ["From the search", "to founding together."],
    sub: "You have the idea, the energy and each other. What’s often missing is that one honest conversation about roles, money and time. Here you can have it, step by step and as equals.",
    areasCta: "See the areas",
    code: "Access with a code.",
    areasTitle: "Four areas.",
    areasAccent: "Each on its own.",
    areasText: "Start where you are right now. On your own with your profile first, or right away together with your team.",
    findTitle: "Find your",
    findAccent: "co-founders.",
    alignTitle: "Understand how",
    alignAccent: "you work.",
    askLabel: "Ask each other:",
    findExample: "Example with made-up profiles",
    alignExample: "Example with made-up names",
    connectExample: "Example with made-up entries",
    setupTitle: "What you talk about",
    setupAccent: "before things blow up.",
    setupIntro: "What isn’t written down, everyone remembers a little differently later. That’s why you write down here what you’ve agreed on, and everyone says yes to it. Just tap a topic.",
    setupCount: "There are 20 topics in total.",
    setupLabel: "Topics in Founder Setup",
    connectTitle: "The network",
    connectAccent: "around your team.",
    connectText: "Ask people who have been through all of it before. Help where you can. And say thanks when someone has helped you along.",
    connectMore: "More about Connect",
    outcomesTitle: "What you hold",
    outcomesAccent: "at the end.",
    numbers: ["one", "two", "three"],
    faqTitle: "Frequently asked",
    faqAccent: "questions.",
    seoTitle: "For founders: find, understand, put it in writing | Made2Found",
    seoDescription: "Find co-founders, understand how you work, and put roles, time, money and decisions in writing. No grades, no types, every share on its own.",
  },

  journey: {
    ariaLabel: "What Made2Found is about",
    headline: ["Talk first.", "Then found."],
    sub: "Find. Understand. Put it in writing. The platform for everyone who founds together.",
    scroll: "Keep scrolling",
    dotsLabel: "Chapters",
    dots: ["Start", "Find", "Align", "Founder Setup", "Connect", "Advisor"],
    chapters: [
      { label: "Find", ghost: "Find", title: "Find co-founders.", text: "You say what you are looking for and what you bring. From many people, a few remain with whom a conversation makes sense." },
      { label: "Align", ghost: "Align", title: "Understand how you work.", text: "How do you work? Where do you tick alike, where differently? Similarities and differences, without grades and without verdicts." },
      { label: "Founder Setup", ghost: "Setup", title: "From conversation to agreement.", text: "Roles, time, money, decisions: written down and confirmed by everyone." },
      { label: "Connect", ghost: "Connect", title: "The network of the founder scene.", text: "Ask people who have done it before. Offer support yourself. Make contacts, help, say thanks." },
      { label: "Advisors and accelerators", ghost: "Advisor", title: "Support, when you want it.", text: "Mentoring, programs and experience from people who move teams forward. They only see what you share." },
    ],
  },

  bridge: {
    label: "What we care about",
    lines: ["Build on what’s good.", "Face what’s hard."],
    paragraphs: [
      "You may know the feeling: you work with the right people and suddenly things click. You lift each other up and everyone brings what they do best.",
      "That is no accident. It happens when you look at what works, know your strengths and use them on purpose.",
      "That is where we help you. And with the difficult parts, too.",
    ],
  },

  doors: {
    title: "Where are you right now?",
    items: [
      { icon: "find", kicker: "Find", title: "I am looking for co-founders", text: "Create a profile, discover people, start a conversation.", cta: "Let’s go →", href: "/start" },
      { icon: "team", kicker: "Align and Founder Setup", title: "We are already a team", text: "Understand how you work and put in writing what you agree on.", cta: "Start as a team →", href: "/start" },
      { icon: "net", kicker: "Connect and support", title: "I support founders or have something to offer", text: "Make visible what you can do and what you need.", cta: "To the network →", href: "#netzwerk" },
    ],
  },

  overview: {
    label: "The whole picture",
    title: "From the search to founding together.",
    sub: "Talk about the things people usually don’t talk about. Honest, appreciative, at eye level. You use each area on its own, and every share stands on its own.",
    find: {
      label: "Find",
      title: "Find co-founders.",
      text: "You share what you’re looking for and what you bring. Others only see your profile if you want them to.",
      bullets: ["Your profile: what you can do, what you wish for and where you want to go", "Discover people who are worth talking to", "You decide who may see you"],
      windowLabel: "Example of the Find people page with made-up profiles",
      bar: "Find", barPage: "Discover",
      bannerKicker: "FIND", bannerTitle: "Find people", bannerText: "Not the perfect match, but people with whom a conversation could be worthwhile.",
      tabs: ["For you", "Search & filter", "Saved"],
      note: FIND_NOTE_EN,
      people: [
        { name: "Mara", letter: "M", tone: "violet", seeks: "looking for tech for her venture", chips: ["Product", "Sales", "Education"] },
        { name: "Jonas", letter: "J", tone: "blue", seeks: "looking for product and sales", chips: ["Tech", "Data", "Health"] },
        { name: "Lea", letter: "L", tone: "teal", seeks: "looking for someone for the business side", chips: ["Design", "Brand", "Sustainability"] },
        { name: "Tarek", letter: "T", tone: "amber", seeks: "looking for tech for his venture", chips: ["Finance", "Operations", "Logistics"] },
      ] as HomepagePerson[],
    },
    align: {
      label: "Align",
      title: "Understand how you work.",
      text: "First you look at yourself, then at the team: where do you tick alike, and where do you work completely differently?",
      bullets: ["Your strengths, your way of working and what matters to you, at a glance", "Where you’re alike and where you’re not", "Plus a question for your conversation, without grades and without verdicts"],
      windowLabel: "Example of the Align overview with a comparison of Anna and Ben",
      bar: "Align", barPage: "We",
      heroKicker: "ALIGN", heroTitle: "Who you are and how you work together",
      names: ["Anna", "Ben"],
      rows: [
        { label: "Deciding", a: "Gather data first, then decide.", b: "Try something quickly and adjust." },
        { label: "Time", a: "Full-time, starting now.", b: "Alongside a job first, full-time later." },
      ],
      both: { label: "What drives you", tag: "Shared", text: "A product people really use day to day." },
      askTitle: "A question for your conversation",
      ask: "When is the data enough for you, and what should Ben be allowed to try in the meantime?",
    },
  },

  setup: {
    label: "Founder Setup",
    title: "What you talk about before things blow up.",
    intro: "Here you put in writing what you have agreed on. A selection of the topics. Tap one.",
    note: "Example questions for orientation, not legal advice.",
    more: "and further topics",
    topics: [
      { t: "Vision and goals", q: "Where do you want to be in three years, and how would you notice?" },
      { t: "Roles", q: "Who is responsible for what, and does everyone see it the same way?" },
      { t: "Decision rights", q: "Who has the final say when you disagree?" },
      { t: "Time commitment", q: "What do you mean by full-time, in hours per week?" },
      { t: "Equity", q: "Who gets how much equity, and why?" },
      { t: "Exit", q: "What happens if one of us leaves?" },
      { t: "Investors", q: "How much dilution is okay for you?" },
    ],
  },

  founder: {
    label: "Why Made2Found exists",
    title: "“Together we can do most things.”",
    paragraphs: [
      "I am tired of the endless “everything is bad”. I want to get stuck in, build something and have us support each other more again.",
      "Many startups fail because of conflicts in the founding team, but if you have the right conversations beforehand and build a stable foundation, a young company can protect itself from such ruptures.",
      "And for many problems, somewhere there is someone who has a solution or can find one. You only have to make the problem visible. That is why I am building Made2Found.",
    ],
    sig: "Maria",
    photoAlt: "Maria, Made2Found",
    more: "More about Maria →",
  },

  net: {
    label: "And beyond",
    title: "The network around your team.",
    sub: "Connect and support are areas of their own. You use them independently of Find, Align and Founder Setup.",
    connect: {
      label: "Connect",
      title: "See a problem? Make it visible.",
      text: "Someone else may find the solution. And if you can do something or have something to offer, show it.",
      bullets: ["Find people, teams and projects", "Make contacts, help, say thanks", "Share opportunities and challenges"],
      more: "More about Connect →", moreHref: "/netzwerk",
      windowLabel: "Example of the Connect page with made-up entries",
      bar: "Connect", barPage: "Discover", view: "View →",
      rows: [
        { kind: "Looking", tone: "seek", title: "Experience with funding applications", meta: "Funding · Berlin" },
        { kind: "Offering", tone: "offer", title: "Feedback on pitch decks", meta: "Pitch · Remote" },
        { kind: "Problem", tone: "problem", title: "Funding applications cost us too much time", meta: "Funding · Germany-wide" },
        { kind: "Offering", tone: "offer", title: "Intro to social ads", meta: "Marketing · Leipzig" },
      ],
    },
    advisor: {
      label: "Advisors and accelerators",
      title: "Support, when you want it.",
      text: "Experience from people who move teams forward. They only see what you share.",
      bullets: ["Experts and mentoring", "Programs and individual support", "Develop and strengthen teams"],
      more: "More for advisors and accelerators →", moreHref: "/fuer-programme",
      windowLabel: "Example of the shares for a support relationship",
      bar: "Team", barPage: "Shares",
      shareTitle: "Who may see what?", shareSub: "Every share stands on its own and can be taken back.",
      shares: [
        { label: "Work profile", who: "for advisor Lena", on: true },
        { label: "Team report", who: "for advisor Lena", on: true },
        { label: "Founder Setup", who: "not shared", on: false },
      ],
    },
  },

  outcomes: {
    title: "What you hold in your hands at the end",
    items: [
      { icon: "person", title: "You know how you tick", text: "You see at a glance how you work, what you can do and where you want to go." },
      { icon: "talk", title: "The conversation many people avoid", text: "You see where you tick differently before it causes trouble. And instead of grades, you get questions to talk about." },
      { icon: "doc", title: "In writing", text: "Roles, time, money and decisions are written down, and everyone has said yes." },
    ],
  },

  faq: {
    title: "Frequently asked questions",
    items: [
      { q: "Do I need a team already?", a: "No. You can start on your own, for example with your profile in Find or your work profile in Align. Team and conversations come in when you are ready." },
      { q: "Who sees my answers?", a: "For now, only you. What others see, you share for each part yourself. Every share stands on its own and can be taken back." },
      { q: "Will I be graded or given a type?", a: FAQ_NO_SCORE_EN },
      { q: "How long does getting started take?", a: "Getting started takes just a few minutes." },
      { q: "What does it cost?", a: PRICE_EN },
      { q: "How do I get access?", a: "Made2Found is in closed beta. If you have an access code, you can start right away. Otherwise, ask us for one." },
      { q: "Can I delete my account again?", a: "Yes, you can delete your account at any time." },
    ],
  },

  closing: {
    title: ["Talking takes a few minutes.", "Not talking can get expensive."],
    accessTitle: "Access to the beta",
    accessText: "Made2Found is in closed beta. We take founders on step by step, personally. Do you have an access code? Then you can start right away. Otherwise, write us briefly who you are and what you plan:",
    accessCta: "Request access by email",
  },

  footer: "Bringing people, skills and ventures together.", legal: "Legal notice", privacy: "Privacy policy", stance: "Our approach", forAdvisors: "For advisors", network: "Network", phone: "On your phone (PDF)",
  seoTitle: "Made2Found – Talk first. Then found.",
  seoDescription: "Find out how you work, see where you tick differently, and put roles, time, money and decisions in writing. Made2Found for co-founders, in closed beta.",
};

export function getHomepageContent(locale: string) {
  return locale === "en" ? en : de;
}
