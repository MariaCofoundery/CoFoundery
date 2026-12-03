import type { AreaKey } from "@/features/reporting/workstyle/model";

/**
 * Berichtstexte der aktuellen Fassung (v5), Ich- und Wir-Bericht.
 *
 * Ton (Align-Berichte, 11/2026): so, wie man es jemandem am Tisch erklaeren
 * wuerde - Fuellwoerter erlaubt, Saetze unterschiedlich lang, nichts doppelt.
 * Die Grenzen aus Phase 10B gelten weiter: Erfahrung ist kein Bauchgefuehl,
 * AMB beschreibt Empfinden und kein Handeln, ORG keine Zuverlaessigkeit, und
 * nichts darueber, wie andere eine Person erleben.
 *
 * Platzhalter im Wir-Text:
 *   {L} / {R}   Namen der Personen am linken (lower) / rechten (upper) Pol
 *   {D} / {O}   bei kleinen Unterschieden: Personen mit klarer Richtung / die uebrigen
 *   {M}         beim Gegensatz: wer dazwischen liegt (keine klare Richtung)
 *   {alle}      "beide" bzw. "alle" ({allen}: "beiden"/"allen"; EN {all})
 *   [schaut|schauen:R]   Verb im Singular/Plural, je nach Zahl der Namen in R
 */

export type IchCopyV5 = {
  direction: { upper: string; lower: string };
  mixedBoth: string;
  /** Ein Satz "Fürs Team" bei klarer Richtung. */
  teamHint: { upper: string; lower: string };
  /** "Fürs Team" bei gemischten Antworten (je nach Situation) - seit 02.12.2026. */
  teamHintOpen: string;
  /*
   * Nur Erfahrung und Unklarheit haben in Fassung 5 eine Skala mit Mitte (Einfluss, Unruhe); die Zweierwahlen kennen
   * keine Mitte. Fuer diese beiden Bereiche: Mitte, gemischt nur nach einer Seite, Kurzsatz, Beschriftungen und die
   * eine klarere Situation bei sonst mittleren Antworten.
   */
  middle?: string;
  teamHintMiddle?: string;
  mixedUpper?: string;
  mixedLower?: string;
  short?: Partial<Record<"upper" | "lower" | "middle", string>>;
  bands?: { upper: string; middle: string; lower: string };
  question?: Partial<Record<"upper" | "lower" | "open", string>>;
  /** "Nur in einer Situation …: <Situation>." - DE als Satzanfang nach "Nur in einer Situation", EN in Klammern. */
  clearer?: { upper: string; lower: string };
};

export type TeamCopyV5 = {
  similar: { upper: string; lower: string; none: string };
  nuance: { upper: string; lower: string; none: string };
  /**
   * summary: EIN Satz, der beide Seiten nennt (er steht auch zugeklappt da).
   * between: wer im Bereich keine klare Richtung hat ({M}) - erscheint nur, wenn es so jemanden gibt (3 und 4 Personen).
   */
  opposite: { summary: string; between: string; example: string; question: string };
  /** Thema fuer die erste Seite ("... solltet ihr euch genauer anschauen: ..."). */
  topic: string;
  /**
   * Vorschlag zum Ausprobieren bei Gegensatz (03.12.2026, abgenommen: https://claude.ai/artifact/DUx9pPAtN8dp1bRP7a2LFH): eine Regel mit
   * Zahl oder Zeitpunkt, fuer alle gleich, ein Startpunkt. Steht auch fuer die Begleitung in der Ihr-Form ("Vorschlag fuers Team").
   */
  proposal: string;
  /** Ein Satz bei "etwas verschieden": worauf man achten kann. */
  nuanceHint: string;
  /** Kurzes Etikett fuer Aufzaehlungen. */
  label: string;
};

export const ICH_V5: Record<AreaKey, IchCopyV5> = {
  EVI: {
    direction: {
      upper: "Du schaust lieber noch einmal genauer hin, bevor du dich festlegst, und auch danach noch, wenn etwas Neues auftaucht. Ein nachvollziehbarer Gegenpunkt ist für dich ein guter Grund, deine Einschätzung zu überprüfen.",
      lower: "Wenn eine Einschätzung einmal steht, lässt du sie meistens auch stehen und machst damit weiter. Neue Infos nimmst du schon mit, aber sie bringen dich nicht so schnell dazu, alles noch mal aufzumachen.",
    },
    mixedBoth: "Mal schaust du bei einer Entscheidung noch einmal genauer hin, mal lässt du sie einfach stehen. Das hängt bei dir ziemlich von der Situation ab.",
    teamHint: {
      upper: "Sag ruhig dazu, ob du gerade nur laut nachdenkst oder bei einer schon gefallenen Entscheidung wirklich noch einmal umlenken willst. Für die anderen ist das ein ziemlicher Unterschied.",
      lower: "Wenn jemand einen Gegenpunkt bringt, sag ruhig, dass du ihn gehört hast, auch wenn du nicht gleich umschwenkst. Dann ist klar, dass er bei dir angekommen ist.",
    },
    teamHintOpen: "Sag ruhig dazu, ob eine Entscheidung für dich schon steht oder ob du sie noch einmal ansehen willst. Bei dir hängt das ja von der Situation ab.",
  },
  EXP: {
    direction: {
      upper: "Was du schon erlebt hast, prägt dein Urteil ziemlich stark. Wenn dir eine Situation bekannt vorkommt, lässt du dich davon leiten, auch wenn eine Lösung auf dem Papier überzeugt oder noch Informationen fehlen.",
      lower: "Frühere Erfahrungen spielen bei deiner Einschätzung eher eine Nebenrolle. Du schaust dir eine Situation lieber so an, wie sie jetzt ist, auch wenn sie dir bekannt vorkommt.",
    },
    mixedBoth: "Manchmal stützt du dich stark auf das, was du schon erlebt hast, in anderen Situationen spielt es kaum eine Rolle.",
    teamHint: {
      upper: "Erzähl ruhig, woher dein Eindruck kommt, also was damals eigentlich passiert ist. Dann können die anderen besser einschätzen, ob es diesmal genauso ist.",
      lower: "Wenn jemand im Team mit „Das kenne ich schon“ kommt, frag ruhig nach, was genau damals war. Da steckt manchmal mehr drin, als man im ersten Moment denkt.",
    },
    teamHintOpen: "Wenn du dich auf frühere Erfahrung stützt, erzähl kurz, woher sie kommt. Und wenn nicht, sag ruhig, warum du diesmal lieber frisch hinschaust.",
    middle: "Frühere Erfahrungen zählen bei dir mit, geben aber selten allein den Ausschlag. Sie sind eher ein Hinweis unter mehreren.",
    teamHintMiddle: "Frag ruhig nach, woher ein „Das kenne ich schon“ kommt, und erzähl deine eigenen Erfahrungen dazu. Dann liegt beides auf dem Tisch.",
    mixedLower: "In manchen Situationen spielt Erfahrung für dich kaum eine Rolle, in anderen zählt sie ein Stück weit mit.",
    short: { middle: "Erfahrung zählt mit." },
    clearer: { upper: "zählt Erfahrung für dich deutlich mehr", lower: "zählt Erfahrung für dich deutlich weniger" },
  },
  EL: {
    direction: {
      upper: "Wenn sich etwas mit wenig Aufwand testen lässt, probierst du es lieber im Kleinen aus, als noch länger darüber zu reden. Ein echter Versuch sagt dir meistens mehr als die nächste Runde am Tisch.",
      lower: "Offene Fragen klärst du lieber erst, im Gespräch oder durch Nachdenken, bevor du etwas ausprobierst. Auch wenn sich etwas im Kleinen testen ließe, willst du vorher wissen, was genau dabei herauskommen soll.",
    },
    mixedBoth: "Mal probierst du etwas einfach aus, mal willst du es vorher klären. Das entscheidest du je nach Situation ziemlich unterschiedlich.",
    teamHint: {
      upper: "Sag vorher kurz, was du mit dem Versuch herausfinden willst. Dann können die anderen besser mitgehen und wissen, was danach mit dem Ergebnis passiert.",
      lower: "Wenn die anderen schon loslegen wollen, sag ruhig, welche Frage du vorher noch geklärt haben möchtest. Dann gibt es einen konkreten Punkt, über den ihr reden könnt.",
    },
    teamHintOpen: "Sag dazu, ob du gerade etwas ausprobieren oder erst klären willst. Dann wissen die anderen, worauf sie sich einstellen können.",
  },
  VOICE: {
    direction: {
      upper: "Wenn dir etwas Wichtiges auffällt, sprichst du es an, auch wenn die anderen sich eigentlich schon einig sind oder fast fertig. Lieber kommt ein Punkt jetzt auf den Tisch als irgendwann später.",
      lower: "Wenn dir ein Gegenpunkt einfällt, wartest du eher erst mal ab, gerade wenn die Runde schon einig ist oder abschließen möchte. Von dir aus sprichst du ihn dann eher nicht gleich an.",
    },
    mixedBoth: "Manches sprichst du gleich an, bei anderem wartest du lieber erst mal ab.",
    teamHint: {
      upper: "Sag ruhig dazu, wie wichtig dir ein Punkt wirklich ist. Dann wiegt nicht jeder Einwand gleich schwer, und die anderen können besser einordnen, worum es dir geht.",
      lower: "Es kann dir helfen, wenn ihr vor wichtigen Entscheidungen ausdrücklich nach offenen Punkten fragt. Und du darfst Dinge ruhig auch mal unfertig ansprechen.",
    },
    teamHintOpen: "Überleg dir, bei welchen Themen du Einwände lieber gleich ansprichst. Und vereinbart im Team einen festen Moment für offene Punkte, dann hängt es nicht von der Situation ab.",
  },
  AMB: {
    // Fassung 5 fragt nach Unruhe ("Wie viel Unruhe löst das bei dir aus?"), deshalb hier durchgehend Unruhe statt "unangenehm".
    direction: {
      upper: "Wenn wichtige Fragen offen bleiben und sich gerade nicht klären lassen, macht dich das eher unruhig. Etwa wenn Rückmeldungen sich widersprechen oder es mehrere mögliche Erklärungen gibt.",
      lower: "Offene Fragen, die sich gerade nicht klären lassen, machen dich eher nicht unruhig. Widersprüchliche Rückmeldungen oder mehrere mögliche Erklärungen bringen dich nicht so schnell aus der Ruhe.",
    },
    mixedBoth: "Manche offenen Situationen machen dich ziemlich unruhig, andere kaum.",
    teamHint: {
      upper: "Es hilft dir wahrscheinlich, wenn offene Punkte wenigstens benannt und irgendwo festgehalten sind. Sag das ruhig so, das ist für die anderen leicht zu machen.",
      lower: "Was dich nicht unruhig macht, kann für andere ganz anders sein. Frag ruhig mal nach, wie es den anderen mit offenen Fragen geht.",
    },
    teamHintOpen: "Sag ruhig, welche offenen Fragen dich gerade unruhig machen. Die anderen können das sonst nicht wissen.",
    middle: "Wenn wichtige Fragen offen bleiben, macht dich das etwas unruhig, aber nicht sehr.",
    teamHintMiddle: "Was dich etwas unruhig macht, kann andere schon ziemlich beunruhigen oder gar nicht. Fragt euch ruhig gegenseitig, wie es euch mit offenen Fragen geht.",
    mixedUpper: "Manche offenen Situationen machen dich ziemlich unruhig, andere nur etwas.",
    mixedLower: "Manche offenen Situationen lassen dich ziemlich ruhig, andere machen dich etwas unruhig.",
    short: { upper: "Offenes macht dich eher unruhig.", lower: "Offenes lässt dich eher ruhig.", middle: "Offenes macht dich etwas unruhig." },
    bands: { upper: "Das macht dich eher unruhig", middle: "Das macht dich etwas unruhig", lower: "Das lässt dich eher ruhig" },
    question: { lower: "Wie gehst du damit um, wenn offene Fragen andere unruhiger machen als dich?" },
    clearer: { upper: "macht dich das deutlich unruhiger", lower: "lässt dich das deutlich ruhiger" },
  },
  ORG: {
    direction: {
      upper: "Bei mehreren Aufgaben oder Abweichungen hältst du lieber Kurs. Du bleibst bei dem, was du gerade machst, konzentrierst dich auf wenige Dinge und änderst deinen Plan erst, wenn eine Abweichung wirklich ins Gewicht fällt.",
      lower: "Du bleibst lieber beweglich. Du hältst mehrere Dinge gleichzeitig in Bewegung, kümmerst dich auch mal sofort um etwas Neues und passt deinen Plan früh an, wenn etwas anders läuft.",
    },
    mixedBoth: "Mal hältst du eher Kurs, mal passt du deinen Plan ziemlich schnell an, je nachdem, worum es gerade geht.",
    teamHint: {
      upper: "Wenn sich die Lage schnell ändert, hilft es, gemeinsam festzulegen, ab wann der Plan wirklich neu gemacht wird. Dann musst du nicht jede Änderung einzeln aushandeln.",
      lower: "Sag Bescheid, wenn du umplanst. Sonst arbeiten die anderen noch nach dem alten Stand und wundern sich.",
    },
    teamHintOpen: "Sag Bescheid, wenn du umplanst, und auch, wenn du bewusst beim alten Plan bleibst. Dann arbeiten alle nach demselben Stand.",
  },
};

export const ICH_V5_EN: Record<AreaKey, IchCopyV5> = {
  EVI: {
    direction: {
      upper: "You'd rather take another close look before you commit, and again afterwards if something new comes up. A reasonable counterpoint is a good reason for you to check your assessment.",
      lower: "Once an assessment stands, you usually let it stand and keep going. You do take new information on board, but it doesn't easily make you reopen everything.",
    },
    mixedBoth: "Sometimes you take another close look at a decision, sometimes you just let it stand. For you that depends quite a bit on the situation.",
    teamHint: {
      upper: "It helps to say whether you're just thinking out loud or really want to change course on a decision that's already made. For the others, that makes quite a difference.",
      lower: "When someone brings a counterpoint, it helps to say you've heard it, even if you don't change course right away. That way it's clear it landed.",
    },
    teamHintOpen: "Say whether a decision already stands for you or whether you want to look at it again. For you that depends on the situation.",
  },
  EXP: {
    direction: {
      upper: "What you've experienced shapes your judgement quite strongly. When a situation feels familiar, you let that guide you, even when a solution looks convincing on paper or information is missing.",
      lower: "Past experience plays more of a side role in how you assess things. You'd rather look at a situation as it is now, even if it feels familiar.",
    },
    mixedBoth: "Sometimes you lean heavily on what you've experienced before, in other situations it hardly plays a role.",
    teamHint: {
      upper: "It helps to tell the others where your impression comes from, what actually happened back then. Then they can better judge whether it applies this time.",
      lower: "When someone on the team says “I've seen this before”, ask what exactly happened. There's sometimes more to it than you'd think at first.",
    },
    teamHintOpen: "When you lean on past experience, say briefly where it comes from. And when you don't, say why you'd rather look with fresh eyes this time.",
    middle: "Past experience counts for you, but rarely decides on its own. It's more one hint among several.",
    teamHintMiddle: "Ask where an “I've seen this before” comes from, and add your own experience. Then both are on the table.",
    mixedLower: "In some situations experience hardly plays a role for you, in others it counts to some extent.",
    short: { middle: "Experience counts too." },
    clearer: { upper: "experience counts clearly more", lower: "experience counts clearly less" },
  },
  EL: {
    direction: {
      upper: "When something can be tested with little effort, you'd rather try it on a small scale than keep talking about it. A real test usually tells you more than another round at the table.",
      lower: "You'd rather clarify open questions first, in conversation or by thinking them through, before you try something. Even when something could be tested on a small scale, you want to know beforehand what it's supposed to show.",
    },
    mixedBoth: "Sometimes you just try something, sometimes you want to clarify it first. You decide that quite differently depending on the situation.",
    teamHint: {
      upper: "Say briefly beforehand what you want to find out with the test. Then the others can follow along and know what happens with the result.",
      lower: "When the others want to get going, say which question you'd like answered first. Then there's a concrete point you can talk about.",
    },
    teamHintOpen: "Say whether you want to try something right now or clarify it first. Then the others know what to expect.",
  },
  VOICE: {
    direction: {
      upper: "When you notice something important, you raise it, even if the others have basically agreed or are almost done. You'd rather put a point on the table now than at some later stage.",
      lower: "When a counterpoint occurs to you, you tend to wait first, especially when the group already agrees or wants to wrap up. You're less likely to raise it on your own straight away.",
    },
    mixedBoth: "Some things you raise right away, with others you'd rather wait a bit.",
    teamHint: {
      upper: "It helps to say how important a point really is to you. Then not every concern carries the same weight, and the others can tell what matters to you.",
      lower: "It may help you if the team explicitly asks for open points before important decisions. And it's fine to raise things before they're fully thought through.",
    },
    teamHintOpen: "Think about which topics you'd rather raise concerns on right away. And agree on a fixed moment for open points in the team, so it doesn't depend on the situation.",
  },
  AMB: {
    direction: {
      upper: "When important questions stay open and can't be settled right now, that tends to make you uneasy. For example when feedback is contradictory or there are several possible explanations.",
      lower: "Open questions that can't be settled right now tend not to make you uneasy. Contradictory feedback or several possible explanations don't easily unsettle you.",
    },
    mixedBoth: "Some open situations make you quite uneasy, others hardly at all.",
    teamHint: {
      upper: "It probably helps you if open points are at least named and written down somewhere. Just say so, it's easy for the others to do.",
      lower: "What doesn't make you uneasy can feel quite different to others. Feel free to ask how the others are doing with open questions.",
    },
    teamHintOpen: "Say which open questions are making you uneasy right now. Otherwise the others can't know.",
    middle: "When important questions stay open, that makes you a little uneasy, but not much.",
    teamHintMiddle: "What makes you a little uneasy can unsettle others a lot, or not at all. Ask each other how you're doing with open questions.",
    mixedUpper: "Some open situations make you quite uneasy, others only a little.",
    mixedLower: "Some open situations hardly unsettle you, others make you a little uneasy.",
    short: { upper: "Open questions tend to make you uneasy.", lower: "Open questions tend not to unsettle you.", middle: "Open questions make you a little uneasy." },
    bands: { upper: "This tends to make you uneasy", middle: "This makes you a little uneasy", lower: "This tends not to unsettle you" },
    question: { lower: "How do you handle it when open questions make others more uneasy than you?" },
    clearer: { upper: "clearly more uneasy", lower: "clearly less unsettled" },
  },
  ORG: {
    direction: {
      upper: "With several tasks or deviations, you'd rather hold a steady course. You stay with what you're doing, focus on a few things and change your plan only when a deviation really matters.",
      lower: "You'd rather stay flexible. You keep several things moving at once, sometimes jump straight to something new and adjust your plan early when things go differently.",
    },
    mixedBoth: "Sometimes you hold a steady course, sometimes you adjust your plan quite quickly, depending on what's at stake.",
    teamHint: {
      upper: "When things change quickly, it helps to agree together on when the plan really gets redone. Then you don't have to negotiate every change on its own.",
      lower: "Let the others know when you change plans. Otherwise they keep working from the old version and wonder what happened.",
    },
    teamHintOpen: "Let the others know when you change plans, and also when you deliberately stick with the old plan. Then everyone works from the same version.",
  },
};

export const TEAM_V5: Record<AreaKey, TeamCopyV5> = {
  EVI: {
    similar: {
      upper: "Ihr schaut {alle} gern noch einmal genauer hin, bevor eine Entscheidung steht. Achtet nur darauf, dass am Ende auch jemand sagt: So, jetzt ist es entschieden.",
      lower: "Ihr lasst Entscheidungen {alle} eher stehen, wenn sie einmal gefallen sind. Passt nur auf, dass trotzdem jemand die Hand hebt, wenn sich wirklich etwas Wichtiges geändert hat.",
      none: "Ihr macht es {alle} von der Situation abhängig, ob ihr über eine gefallene Entscheidung noch einmal sprecht. Sagt euch dann am besten kurz, woran ihr gerade seid.",
    },
    nuance: {
      upper: "{D} [schaut|schauen:D] bei neuen Infos eher noch einmal genauer hin, bei {O} hängt das mehr von der Situation ab. So weit liegt ihr da nicht auseinander.",
      lower: "{D} [lässt|lassen:D] eine Entscheidung eher stehen, bei {O} hängt das mehr von der Situation ab. So weit liegt ihr da nicht auseinander.",
      none: "In einzelnen Situationen antwortet ihr etwas unterschiedlich, aber bei niemandem zeigt sich eine klare Richtung.",
    },
    opposite: {
      summary: "{R} [schaut|schauen:R] bei neuen Infos lieber noch einmal genauer hin, {L} [lässt|lassen:L] eine Entscheidung eher stehen, wenn sie einmal gefallen ist.",
      between: "Bei {M} hängt das von der Situation ab.",
      example: "Zum Beispiel [könnte|könnten:L] {L} einen neuen Preis schon Kunden genannt haben, während {R} ihn nach einem Angebot der Konkurrenz noch einmal besprechen [will|wollen:R]. Gilt der Preis dann oder nicht?",
      question: "Was muss passieren, damit ihr eine gefallene Entscheidung noch einmal aufmacht, und wer darf das anstoßen?",
    },
    topic: "wann ihr eine Entscheidung noch einmal aufmacht",
    label: "Entscheidungen",
    proposal: "Eine gefallene Entscheidung macht ihr nur neu auf, wenn eine neue Zahl, eine Kundenrückmeldung oder ein Angebot sie direkt betrifft. Wer das will, sagt es innerhalb von zwei Tagen, nachdem die Info da ist, und bringt den Grund mit. Bis dahin gilt die Entscheidung.",
    nuanceHint: "Sagt kurz dazu, ob eine Entscheidung für euch schon steht. Sonst rechnet eine Person mit „fertig“ und die andere noch mit Nachdenken.",
  },
  EXP: {
    similar: {
      upper: "Ihr verlasst euch {alle} ziemlich auf eure Erfahrung. Spannend wird es bei Themen, die für euch wirklich neu sind, oder wenn eure Erfahrungen in verschiedene Richtungen zeigen.",
      lower: "Ihr schaut {alle} lieber auf die aktuelle Lage als auf frühere Erfahrungen. Wenn doch mal jemand sagt „Das kenne ich schon“, lohnt es sich, kurz nachzufragen, was damals war.",
      none: "Ihr gewichtet Erfahrung {alle} ziemlich ähnlich: Sie zählt bei euch, aber nicht immer gleich stark.",
    },
    nuance: {
      upper: "{D} [verlässt|verlassen:D] sich eher auf frühere Erfahrungen, {O} [wägt|wägen:O] das mehr von Fall zu Fall ab.",
      lower: "Bei {D} spielen frühere Erfahrungen eher eine Nebenrolle, {O} [stützt|stützen:O] sich zum Teil darauf.",
      none: "In einzelnen Situationen gewichtet ihr Erfahrung etwas unterschiedlich, aber bei niemandem zeigt sich eine klare Richtung.",
    },
    opposite: {
      summary: "{R} [lässt|lassen:R] sich stark davon leiten, was schon einmal funktioniert hat oder eben nicht, {L} [schaut|schauen:L] lieber frisch auf die Lage, auch wenn sie bekannt vorkommt.",
      between: "{M} [stützt|stützen:M] sich mal mehr, mal weniger auf Erfahrung.",
      example: "Zum Beispiel [könnte|könnten:R] {R} bei einem Vertriebsweg sofort abwinken, weil das beim letzten Mal nicht geklappt hat, während {L} ihn trotzdem ausprobieren [will|wollen:L]. Dann steht eine Erfahrung gegen eine offene Frage, und das gegeneinander abzuwägen ist gar nicht so leicht.",
      question: "Wie viel Gewicht bekommt bei euch ein „Das kenne ich schon“, und woran merkt ihr, ob die alte Erfahrung zur neuen Lage passt?",
    },
    topic: "wie viel Gewicht frühere Erfahrungen bei euch haben",
    label: "Erfahrung",
    proposal: "Wer mit „Das kenne ich schon“ argumentiert, erzählt in zwei Sätzen, was damals passiert ist und was diesmal anders sein könnte. Seid ihr euch danach nicht einig, macht ihr einen kleinen Test, statt weiter zu diskutieren.",
    nuanceHint: "Wenn jemand mit früheren Erfahrungen argumentiert, fragt kurz nach, was damals war. So wird aus einem Eindruck etwas, worüber ihr reden könnt.",
  },
  EL: {
    similar: {
      upper: "Ihr probiert {alle} lieber etwas aus, als lange darüber zu reden. Achtet nur darauf, dass jemand festhält, was ihr aus einem Versuch gelernt habt, sonst testet ihr irgendwann dasselbe zweimal.",
      lower: "Ihr klärt Fragen {alle} gern erst, bevor ihr etwas ausprobiert. Das kann auch heißen, dass ihr länger im Gespräch bleibt als nötig. Manchmal ist ein kleiner Test der kürzere Weg.",
      none: "Ihr wechselt {alle} ganz pragmatisch zwischen Ausprobieren und Klären.",
    },
    nuance: {
      upper: "{D} [probiert|probieren:D] eher aus, {O} [entscheidet|entscheiden:O] das von Fall zu Fall.",
      lower: "{D} [klärt|klären:D] lieber erst, {O} [entscheidet|entscheiden:O] das von Fall zu Fall.",
      none: "In einzelnen Situationen geht ihr etwas unterschiedlich vor, aber bei niemandem zeigt sich eine klare Richtung.",
    },
    opposite: {
      summary: "{R} [will|wollen:R] lieber schnell etwas im Kleinen ausprobieren, {L} [klärt|klären:L] die Frage lieber vorher im Gespräch.",
      between: "{M} [entscheidet|entscheiden:M] das von Fall zu Fall.",
      example: "Zum Beispiel [könnte|könnten:R] {R} schon eine Testseite gebaut haben, um die Nachfrage zu prüfen, während {L} noch gar nicht sicher [ist|sind:L], ob ihr überhaupt die richtige Zielgruppe anpeilt. Das könnte sich ergänzen, wenn ihr wisst, wann ihr redet und wann ihr testet.",
      question: "Woran merkt ihr, dass eine Frage reif für einen Versuch ist, und wer entscheidet danach, was aus dem Ergebnis folgt?",
    },
    topic: "wann ihr etwas ausprobiert und wann ihr erst klärt",
    label: "Ausprobieren",
    proposal: "Vor jedem Versuch schreibt ihr in einem Satz auf, was er zeigen soll und woran ihr seht, ob er geklappt hat. Kostet ein Versuch mehr als zwei Tage oder Geld, sprecht ihr vorher kurz darüber.",
    nuanceHint: "Klärt vor einem Versuch kurz, was er zeigen soll. Dann können auch die mitgehen, die lieber erst klären.",
  },
  VOICE: {
    similar: {
      upper: "Ihr sprecht {alle} an, was euch auffällt, und zwar eher früher als später. Bei vielen kleinen Einwänden hilft es, kurz zu sagen, wie wichtig einem der Punkt ist.",
      lower: "Ihr wartet {alle} eher ab, bevor ihr einen Einwand ansprecht, gerade wenn die Runde schon einig ist. Dann kann ein wichtiger Punkt auch mal länger liegen bleiben. Ein fester Moment, in dem ihr ausdrücklich nach offenen Punkten fragt, kann da viel ausmachen.",
      none: "Ihr sprecht Einwände {alle} je nach Situation an. Achtet darauf, dass die wichtigen Punkte nicht davon abhängen, wie die Stimmung gerade ist.",
    },
    nuance: {
      upper: "{D} [spricht|sprechen:D] Einwände eher gleich an, {O} [macht|machen:O] das je nach Situation.",
      lower: "{D} [wartet|warten:D] mit Einwänden eher ab, {O} [macht|machen:O] das je nach Situation.",
      none: "In einzelnen Situationen geht ihr mit Einwänden etwas unterschiedlich um, aber bei niemandem zeigt sich eine klare Richtung.",
    },
    opposite: {
      summary: "{R} [spricht|sprechen:R] einen Einwand lieber gleich an, {L} [wartet|warten:L] eher erst mal ab, gerade wenn die Runde schon einig ist.",
      between: "{M} [spricht|sprechen:M] manches gleich an und [wartet|warten:M] bei anderem ab.",
      example: "Zum Beispiel könntet ihr euch bei der ersten Einstellung schon fast einig sein, und {L} [hat|haben:L] noch Bedenken, [sagt|sagen:L] aber nichts. Wenn die Bedenken Wochen später doch kommen, kann das für {R} ziemlich überraschend sein.",
      question: "Wie fragt ihr vor wichtigen Entscheidungen nach offenen Punkten, und zählt ein Einwand auch dann noch, wenn er spät kommt?",
    },
    topic: "wie ihr Einwände ansprecht",
    label: "Einwände",
    proposal: "Vor jeder größeren Entscheidung fragt ihr reihum: „Gibt es noch einen Einwand?“ Spätere Einwände zählen trotzdem, kommen aber erst auf eine Liste fürs nächste Treffen, statt die laufende Arbeit zu stoppen.",
    nuanceHint: "Fragt vor wichtigen Entscheidungen ausdrücklich nach Einwänden. Wer eher abwartet, sagt sonst manchmal erst später etwas.",
  },
  AMB: {
    similar: {
      upper: "Offene Fragen machen euch {alle} eher unruhig. Das kann sich gegenseitig hochschaukeln, gerade am Anfang, wenn ohnehin vieles offen ist. Schreibt offene Fragen ruhig bewusst auf, mit einem Datum, bis wann ihr sie klären wollt.",
      lower: "Offene Fragen machen euch {alle} eher nicht unruhig. Passt nur auf, dass wichtige Punkte trotzdem irgendwann geklärt werden und nicht einfach ewig mitlaufen.",
      none: "Ihr empfindet offene Situationen {alle} ähnlich: Manche machen euch unruhig, andere kaum.",
    },
    nuance: {
      upper: "Offene Fragen machen {D} eher unruhig, {O} [empfindet|empfinden:O] das mal so, mal so.",
      lower: "Offene Fragen machen {D} eher nicht unruhig, {O} [empfindet|empfinden:O] das mal so, mal so.",
      none: "In einzelnen Situationen empfindet ihr Offenes etwas unterschiedlich, aber bei niemandem zeigt sich eine klare Richtung.",
    },
    opposite: {
      summary: "Wenn wichtige Fragen offen bleiben, macht das {R} ziemlich unruhig, {L} eher nicht.",
      between: "{M} [empfindet|empfinden:M] das mal so, mal so.",
      example: "Zum Beispiel könnte die Finanzierung noch offen sein. {R} geht das kaum aus dem Kopf, für {L} ist es eine offene Frage unter vielen. Das sagt noch nichts darüber, wie ihr dann handelt, aber es fühlt sich für euch ziemlich unterschiedlich an.",
      question: "Welche offenen Fragen sind gerade wirklich wichtig, und bis wann wollt ihr sie geklärt haben?",
    },
    topic: "wie unruhig euch offene Fragen machen",
    label: "offene Fragen",
    proposal: "Wichtige offene Fragen kommen auf eine gemeinsame Liste, mit Namen, wer sich kümmert, und einem Datum, bis wann ihr sie klärt oder bewusst offen lasst. Einmal die Woche schaut ihr kurz drauf.",
    nuanceHint: "Haltet wichtige offene Fragen kurz fest. Was eine Person kaum stört, kann eine andere länger beschäftigen.",
  },
  ORG: {
    similar: {
      upper: "Ihr haltet {alle} lieber Kurs und ändert einen Plan erst, wenn eine Abweichung ins Gewicht fällt. Wenn sich draußen schnell etwas ändert, braucht ihr einen Punkt, an dem ihr bewusst sagt: Jetzt planen wir neu.",
      lower: "Ihr plant {alle} gern um, wenn sich etwas ändert, und habt oft mehrere Dinge gleichzeitig in Bewegung. Damit ihr nicht in verschiedene Richtungen lauft, lohnt sich ein kurzer gemeinsamer Blick auf die Prioritäten, zum Beispiel einmal die Woche.",
      none: "Ihr geht {alle} ähnlich mit Plänen um: Mal haltet ihr Kurs, mal passt ihr an.",
    },
    nuance: {
      upper: "{D} [hält|halten:D] eher Kurs, {O} [passt|passen:O] den Plan je nach Lage an.",
      lower: "{D} [passt|passen:D] den Plan eher früh an, {O} [entscheidet|entscheiden:O] das je nach Lage.",
      none: "In einzelnen Situationen geht ihr mit Plänen etwas unterschiedlich um, aber bei niemandem zeigt sich eine klare Richtung.",
    },
    opposite: {
      summary: "{L} [plant|planen:L] schnell um, wenn sich etwas ändert, {R} [hält|halten:R] lieber Kurs und [bleibt|bleiben:R] erst mal bei der laufenden Arbeit.",
      between: "{M} [macht|machen:M] das je nach Lage.",
      example: "Zum Beispiel könnte ein großer Kunde nach einer Sonderfunktion fragen. {L} [will|wollen:L] sofort umschwenken, {R} [möchte|möchten:R] erst die laufende Arbeit fertig machen. Wer setzt dann die Prioritäten?",
      question: "Ab wann betrifft eine Änderung euren gemeinsamen Plan, und wer setzt dann die Prioritäten neu?",
    },
    topic: "wie ihr mit Plänen und Prioritäten umgeht",
    label: "Pläne und Prioritäten",
    proposal: "Einmal die Woche legt ihr die drei wichtigsten Dinge fest. Wer davon abweichen will, sagt es vorher, nicht hinterher. Bei einem echten Notfall, etwa einem großen Kunden, darf jede Person sofort umplanen und sagt am selben Tag Bescheid.",
    nuanceHint: "Sagt Bescheid, wenn ihr umplant. Wer eher Kurs hält, arbeitet sonst noch nach dem alten Plan.",
  },
};

export const TEAM_V5_EN: Record<AreaKey, TeamCopyV5> = {
  EVI: {
    similar: {
      upper: "You {all} like to take another close look before a decision is final. Just make sure someone eventually says: right, that's decided.",
      lower: "You {all} tend to let decisions stand once they're made. Just make sure someone still speaks up when something important really has changed.",
      none: "You {all} decide case by case whether to talk again about a decision that's already made. It helps to tell each other briefly where you stand.",
    },
    nuance: {
      upper: "{D} [tends|tend:D] to take another close look when new information comes in; for {O} it depends more on the situation. You're not that far apart here.",
      lower: "{D} [tends|tend:D] to let a decision stand; for {O} it depends more on the situation. You're not that far apart here.",
      none: "You answer a little differently in some situations, but no one shows a clear direction.",
    },
    opposite: {
      summary: "{R} [prefers|prefer:R] to take another close look when new information comes in; {L} [tends|tend:L] to let a decision stand once it's made.",
      between: "For {M} it depends on the situation.",
      example: "For example, {L} might already have quoted a new price to customers while {R} [wants|want:R] to discuss it again after a competitor's offer. Does the price stand or not?",
      question: "What has to happen for you to reopen a decision you've made, and who gets to raise it?",
    },
    topic: "when you reopen a decision",
    label: "decisions",
    proposal: "You only reopen a decision once it's made if a new number, customer feedback or an offer directly affects it. Whoever wants to reopen it says so within two days of the new information arriving and brings the reason. Until then the decision stands.",
    nuanceHint: "Say briefly whether a decision already stands for you. Otherwise one person counts on “done” while another is still thinking.",
  },
  EXP: {
    similar: {
      upper: "You {all} rely quite a lot on your experience. It gets interesting with topics that are genuinely new to you, or when your experiences point in different directions.",
      lower: "You {all} prefer to look at the current situation rather than past experience. When someone does say “I've seen this before”, it's worth asking what happened back then.",
      none: "You {all} weigh experience quite similarly: it counts, but not always to the same degree.",
    },
    nuance: {
      upper: "{D} [relies|rely:D] more on past experience; {O} [weighs|weigh:O] it case by case.",
      lower: "For {D}, past experience plays more of a side role; {O} partly [draws|draw:O] on it.",
      none: "You weigh experience a little differently in some situations, but no one shows a clear direction.",
    },
    opposite: {
      summary: "{R} [is|are:R] strongly guided by what has worked before, or hasn't; {L} [prefers|prefer:L] to look at the situation with fresh eyes, even when it feels familiar.",
      between: "{M} [draws|draw:M] on experience sometimes more, sometimes less.",
      example: "For example, {R} might dismiss a sales channel right away because it didn't work last time, while {L} [wants|want:L] to try it anyway. Then experience stands against an open question, and weighing the two isn't that easy.",
      question: "How much weight does “I've seen this before” get with you, and how do you tell whether the old experience fits the new situation?",
    },
    topic: "how much weight past experience gets",
    label: "experience",
    proposal: "Whoever argues with “I've seen this before” explains in two sentences what happened back then and what might be different this time. If you still disagree after that, you run a small test instead of arguing further.",
    nuanceHint: "When someone argues from past experience, ask briefly what happened back then. That turns an impression into something you can talk about.",
  },
  EL: {
    similar: {
      upper: "You {all} would rather try something than talk about it for long. Just make sure someone writes down what you learned from a test, or you'll end up testing the same thing twice.",
      lower: "You {all} like to clarify questions before trying anything. That can also mean you stay in discussion longer than needed. Sometimes a small test is the shorter route.",
      none: "You {all} switch pragmatically between trying things out and clarifying first.",
    },
    nuance: {
      upper: "{D} [tends|tend:D] to try things out; {O} [decides|decide:O] case by case.",
      lower: "{D} [prefers|prefer:D] to clarify first; {O} [decides|decide:O] case by case.",
      none: "You go about it a little differently in some situations, but no one shows a clear direction.",
    },
    opposite: {
      summary: "{R} [wants|want:R] to try something on a small scale quickly; {L} would rather clarify the question in conversation first.",
      between: "{M} [decides|decide:M] case by case.",
      example: "For example, {R} might already have built a test page to check demand while {L} [is|are:L] not even sure you're aiming at the right audience. This could complement each other if you know when you talk and when you test.",
      question: "How do you know a question is ready for a test, and who decides afterwards what follows from the result?",
    },
    topic: "when you try things out and when you clarify first",
    label: "trying things out",
    proposal: "Before every test you write down in one sentence what it should show and how you'll know whether it worked. If a test costs more than two days or money, you talk about it briefly first.",
    nuanceHint: "Before a test, clarify briefly what it should show. Then those who prefer to clarify first can come along too.",
  },
  VOICE: {
    similar: {
      upper: "You {all} raise what you notice, and sooner rather than later. With lots of small concerns it helps to say briefly how important a point is to you.",
      lower: "You {all} tend to wait before raising a concern, especially when the group already agrees. An important point can then sit for a while. A fixed moment where you explicitly ask for open points can make a real difference.",
      none: "You {all} raise concerns depending on the situation. Make sure the important points don't depend on the mood of the moment.",
    },
    nuance: {
      upper: "{D} [tends|tend:D] to raise concerns right away; {O} [does|do:O] so depending on the situation.",
      lower: "{D} [tends|tend:D] to hold back concerns at first; {O} [does|do:O] so depending on the situation.",
      none: "You handle concerns a little differently in some situations, but no one shows a clear direction.",
    },
    opposite: {
      summary: "{R} would rather raise a concern right away; {L} [tends|tend:L] to wait first, especially when the group already agrees.",
      between: "{M} [raises|raise:M] some things right away and [waits|wait:M] on others.",
      example: "For example, you might almost agree on your first hire while {L} still [has|have:L] doubts but [says|say:L] nothing. If those doubts come up weeks later, that can be quite a surprise for {R}.",
      question: "How do you ask for open points before important decisions, and does a concern still count when it comes late?",
    },
    topic: "how you raise concerns",
    label: "concerns",
    proposal: "Before every bigger decision you go round and ask: “Any objections left?” Later objections still count, but they go on a list for the next meeting first instead of stopping the work in progress.",
    nuanceHint: "Before important decisions, ask explicitly for objections. Whoever tends to wait otherwise sometimes only speaks up later.",
  },
  AMB: {
    similar: {
      upper: "Open questions tend to make {all} of you uneasy. That can build on itself, especially early on when a lot is open anyway. It may help to write open questions down deliberately, with a date by which you want them settled.",
      lower: "Open questions tend not to make {all} of you uneasy. Just make sure important points still get settled at some point instead of running along forever.",
      none: "You {all} feel similarly about open situations: some make you uneasy, others hardly at all.",
    },
    nuance: {
      upper: "Open questions tend to make {D} uneasy; {O} [feels|feel:O] it one way or the other.",
      lower: "Open questions tend not to make {D} uneasy; {O} [feels|feel:O] it one way or the other.",
      none: "You feel a little differently about open situations at times, but no one shows a clear direction.",
    },
    opposite: {
      summary: "When important questions stay open, that makes {R} quite uneasy, {L} less so.",
      between: "{M} [feels|feel:M] it one way or the other.",
      example: "For example, funding might still be open. {R} can hardly stop thinking about it; for {L} it's one open question among many. That says nothing yet about how you act, but it can feel quite different to each of you.",
      question: "Which open questions really matter right now, and by when do you want them settled?",
    },
    topic: "how uneasy open questions make you",
    label: "open questions",
    proposal: "Important open questions go on a shared list, with the name of whoever takes care of it and a date by which you settle it or deliberately leave it open. Once a week you take a quick look.",
    nuanceHint: "Write important open questions down briefly. What hardly bothers one person can occupy another for longer.",
  },
  ORG: {
    similar: {
      upper: "You {all} would rather hold a steady course and change a plan only when a deviation matters. When things change quickly outside, you need a point where you deliberately say: now we replan.",
      lower: "You {all} like to replan when things change and often have several things going at once. So you don't drift in different directions, a short shared look at priorities is worth it, say once a week.",
      none: "You {all} handle plans similarly: sometimes you hold course, sometimes you adjust.",
    },
    nuance: {
      upper: "{D} [tends|tend:D] to hold course; {O} [adjusts|adjust:O] the plan depending on the situation.",
      lower: "{D} [tends|tend:D] to adjust the plan early; {O} [decides|decide:O] depending on the situation.",
      none: "You handle plans a little differently in some situations, but no one shows a clear direction.",
    },
    opposite: {
      summary: "{L} [replans|replan:L] quickly when things change; {R} would rather hold course and stay with the work in progress.",
      between: "{M} [handles|handle:M] it depending on the situation.",
      example: "For example, a big customer might ask for a special feature. {L} [wants|want:L] to switch right away, {R} would rather finish the current work first. Who sets the priorities then?",
      question: "When does a change affect your shared plan, and who resets the priorities then?",
    },
    topic: "how you handle plans and priorities",
    label: "plans and priorities",
    proposal: "Once a week you set the three most important things. Whoever wants to deviate says so beforehand, not afterwards. In a real emergency, such as a big customer, anyone may replan right away and lets the others know the same day.",
    nuanceHint: "Say so when you replan. Whoever tends to hold course otherwise keeps working from the old plan.",
  },
};

/**
 * Fuer die Begleitung (03.12.2026, abgenommen: https://claude.ai/artifact/MKZiKDbsvVBe4demDHzzBU): alles Beschreibende in der dritten Person,
 * die Fragen bleiben in der Ihr-Form (sie stehen unter "Frage ans Team" und lassen sich woertlich stellen). Nur die Texte, die das Team
 * ansprechen; Saetze mit Namen sind schon in der dritten Person und bleiben. {Alle}: "Beide" / "Alle drei" / "Alle vier".
 */
export type TeamCopyV5Staff = {
  similar: { upper: string; lower: string; none: string };
  nuance?: Partial<TeamCopyV5["nuance"]>;
  example?: string;
  topic: string;
  nuanceHint: string;
};

export const TEAM_V5_STAFF: Record<AreaKey, TeamCopyV5Staff> = {
  EVI: {
    similar: {
      upper: "{Alle} schauen gern noch einmal genauer hin, bevor eine Entscheidung steht. Wichtig ist nur, dass am Ende auch jemand sagt: So, jetzt ist es entschieden.",
      lower: "{Alle} lassen Entscheidungen eher stehen, wenn sie einmal gefallen sind. Wichtig ist nur, dass trotzdem jemand die Hand hebt, wenn sich wirklich etwas Wichtiges geändert hat.",
      none: "{Alle} machen es von der Situation abhängig, ob sie über eine gefallene Entscheidung noch einmal sprechen. Hilfreich ist, wenn sie sich dann kurz sagen, woran sie gerade sind.",
    },
    nuance: {
      upper: "{D} [schaut|schauen:D] bei neuen Infos eher noch einmal genauer hin, bei {O} hängt das mehr von der Situation ab. So weit liegen sie da nicht auseinander.",
      lower: "{D} [lässt|lassen:D] eine Entscheidung eher stehen, bei {O} hängt das mehr von der Situation ab. So weit liegen sie da nicht auseinander.",
      none: "In einzelnen Situationen antworten sie etwas unterschiedlich, aber bei niemandem zeigt sich eine klare Richtung.",
    },
    topic: "wann Entscheidungen noch einmal aufgemacht werden",
    nuanceHint: "Hilfreich ist, wenn sie kurz dazusagen, ob eine Entscheidung für sie schon steht. Sonst rechnet eine Person mit „fertig“ und die andere noch mit Nachdenken.",
  },
  EXP: {
    similar: {
      upper: "{Alle} verlassen sich ziemlich auf ihre Erfahrung. Spannend wird es bei Themen, die für das Team wirklich neu sind, oder wenn die Erfahrungen in verschiedene Richtungen zeigen.",
      lower: "{Alle} schauen lieber auf die aktuelle Lage als auf frühere Erfahrungen. Wenn doch mal jemand sagt „Das kenne ich schon“, lohnt es sich, kurz nachzufragen, was damals war.",
      none: "{Alle} gewichten Erfahrung ziemlich ähnlich: Sie zählt, aber nicht immer gleich stark.",
    },
    nuance: { none: "In einzelnen Situationen gewichten sie Erfahrung etwas unterschiedlich, aber bei niemandem zeigt sich eine klare Richtung." },
    topic: "wie viel Gewicht frühere Erfahrungen haben",
    nuanceHint: "Es lohnt sich, kurz nachzufragen, was damals war, wenn jemand mit früheren Erfahrungen argumentiert. So wird aus einem Eindruck etwas, worüber sie reden können.",
  },
  EL: {
    similar: {
      upper: "{Alle} probieren lieber etwas aus, als lange darüber zu reden. Wichtig ist, dass jemand festhält, was ein Versuch gezeigt hat, sonst testet das Team irgendwann dasselbe zweimal.",
      lower: "{Alle} klären Fragen gern erst, bevor sie etwas ausprobieren. Das kann heißen, dass das Team länger im Gespräch bleibt als nötig. Manchmal ist ein kleiner Test der kürzere Weg.",
      none: "{Alle} wechseln ganz pragmatisch zwischen Ausprobieren und Klären.",
    },
    nuance: { none: "In einzelnen Situationen gehen sie etwas unterschiedlich vor, aber bei niemandem zeigt sich eine klare Richtung." },
    example: "Zum Beispiel [könnte|könnten:R] {R} schon eine Testseite gebaut haben, um die Nachfrage zu prüfen, während {L} noch gar nicht sicher [ist|sind:L], ob das Team überhaupt die richtige Zielgruppe anpeilt. Das könnte sich ergänzen, wenn klar ist, wann das Team redet und wann es testet.",
    topic: "wann ausprobiert und wann erst geklärt wird",
    nuanceHint: "Sinnvoll ist, vor einem Versuch kurz zu klären, was er zeigen soll. Dann können auch die mitgehen, die lieber erst klären.",
  },
  VOICE: {
    similar: {
      upper: "{Alle} sprechen an, was ihnen auffällt, und zwar eher früher als später. Bei vielen kleinen Einwänden hilft es, kurz zu sagen, wie wichtig einem der Punkt ist.",
      lower: "{Alle} warten eher ab, bevor sie einen Einwand ansprechen, gerade wenn die Runde schon einig ist. Dann kann ein wichtiger Punkt auch mal länger liegen bleiben. Ein fester Moment, in dem das Team ausdrücklich nach offenen Punkten fragt, kann da viel ausmachen.",
      none: "{Alle} sprechen Einwände je nach Situation an. Wichtig ist, dass die wichtigen Punkte nicht davon abhängen, wie die Stimmung gerade ist.",
    },
    nuance: { none: "In einzelnen Situationen gehen sie mit Einwänden etwas unterschiedlich um, aber bei niemandem zeigt sich eine klare Richtung." },
    example: "Zum Beispiel könnte das Team bei der ersten Einstellung schon fast einig sein, und {L} [hat|haben:L] noch Bedenken, [sagt|sagen:L] aber nichts. Wenn die Bedenken Wochen später doch kommen, kann das für {R} ziemlich überraschend sein.",
    topic: "wie Einwände angesprochen werden",
    nuanceHint: "Hilfreich ist eine ausdrückliche Frage nach Einwänden vor wichtigen Entscheidungen. Wer eher abwartet, sagt sonst manchmal erst später etwas.",
  },
  AMB: {
    similar: {
      upper: "{Alle} werden bei offenen Fragen eher unruhig. Das kann sich gegenseitig hochschaukeln, gerade am Anfang, wenn ohnehin vieles offen ist. Es hilft, offene Fragen bewusst aufzuschreiben, mit einem Datum, bis wann sie geklärt sein sollen.",
      lower: "{Alle} werden bei offenen Fragen eher nicht unruhig. Wichtig ist nur, dass wichtige Punkte trotzdem irgendwann geklärt werden und nicht ewig mitlaufen.",
      none: "{Alle} empfinden offene Situationen ähnlich: Manche machen sie unruhig, andere kaum.",
    },
    nuance: { none: "In einzelnen Situationen empfinden sie Offenes etwas unterschiedlich, aber bei niemandem zeigt sich eine klare Richtung." },
    example: "Zum Beispiel könnte die Finanzierung noch offen sein. {R} geht das kaum aus dem Kopf, für {L} ist es eine offene Frage unter vielen. Das sagt noch nichts darüber, wie sie dann handeln, aber es fühlt sich für sie ziemlich unterschiedlich an.",
    topic: "wie unruhig offene Fragen machen",
    nuanceHint: "Es lohnt sich, wichtige offene Fragen kurz festzuhalten. Was eine Person kaum stört, kann eine andere länger beschäftigen.",
  },
  ORG: {
    similar: {
      upper: "{Alle} halten lieber Kurs und ändern einen Plan erst, wenn eine Abweichung ins Gewicht fällt. Wenn sich draußen schnell etwas ändert, braucht das Team einen Punkt, an dem es bewusst sagt: Jetzt planen wir neu.",
      lower: "{Alle} planen gern um, wenn sich etwas ändert, und haben oft mehrere Dinge gleichzeitig in Bewegung. Damit sie nicht in verschiedene Richtungen laufen, lohnt sich ein kurzer gemeinsamer Blick auf die Prioritäten, zum Beispiel einmal die Woche.",
      none: "{Alle} gehen ähnlich mit Plänen um: Mal halten sie Kurs, mal passen sie an.",
    },
    nuance: { none: "In einzelnen Situationen gehen sie mit Plänen etwas unterschiedlich um, aber bei niemandem zeigt sich eine klare Richtung." },
    topic: "wie mit Plänen und Prioritäten umgegangen wird",
    nuanceHint: "Sinnvoll ist, Bescheid zu sagen, wenn jemand umplant. Wer eher Kurs hält, arbeitet sonst noch nach dem alten Plan.",
  },
};

export const TEAM_V5_STAFF_EN: Record<AreaKey, TeamCopyV5Staff> = {
  EVI: {
    similar: {
      upper: "{All} like to take another close look before a decision is final. It just matters that someone eventually says: right, that's decided.",
      lower: "{All} tend to let decisions stand once they're made. It just matters that someone still speaks up when something important really has changed.",
      none: "{All} decide case by case whether to talk again about a decision that's already made. It helps when they tell each other briefly where they stand.",
    },
    nuance: {
      upper: "{D} [tends|tend:D] to take another close look when new information comes in; for {O} it depends more on the situation. They're not that far apart here.",
      lower: "{D} [tends|tend:D] to let a decision stand; for {O} it depends more on the situation. They're not that far apart here.",
      none: "They answer a little differently in some situations, but no one shows a clear direction.",
    },
    topic: "when decisions get reopened",
    nuanceHint: "It helps when they say briefly whether a decision already stands for them. Otherwise one person counts on “done” while another is still thinking.",
  },
  EXP: {
    similar: {
      upper: "{All} rely quite a lot on their experience. It gets interesting with topics that are genuinely new to the team, or when their experiences point in different directions.",
      lower: "{All} prefer to look at the current situation rather than past experience. When someone does say “I've seen this before”, it's worth asking what happened back then.",
      none: "{All} weigh experience quite similarly: it counts, but not always to the same degree.",
    },
    nuance: { none: "They weigh experience a little differently in some situations, but no one shows a clear direction." },
    topic: "how much weight past experience gets",
    nuanceHint: "It's worth asking briefly what happened back then when someone argues from past experience. That turns an impression into something they can talk about.",
  },
  EL: {
    similar: {
      upper: "{All} would rather try something than talk about it for long. It matters that someone writes down what a test showed, or the team will end up testing the same thing twice.",
      lower: "{All} like to clarify questions before trying anything. That can mean the team stays in discussion longer than needed. Sometimes a small test is the shorter route.",
      none: "{All} switch pragmatically between trying things out and clarifying first.",
    },
    nuance: { none: "They go about it a little differently in some situations, but no one shows a clear direction." },
    example: "For example, {R} might already have built a test page to check demand while {L} [is|are:L] not even sure the team is aiming at the right audience. This could complement each other once it's clear when the team talks and when it tests.",
    topic: "when things get tried out and when they get clarified first",
    nuanceHint: "It makes sense to clarify briefly before a test what it should show. Then those who prefer to clarify first can come along too.",
  },
  VOICE: {
    similar: {
      upper: "{All} raise what they notice, and sooner rather than later. With lots of small concerns it helps to say briefly how important a point is.",
      lower: "{All} tend to wait before raising a concern, especially when the group already agrees. An important point can then sit for a while. A fixed moment where the team explicitly asks for open points can make a real difference.",
      none: "{All} raise concerns depending on the situation. It matters that the important points don't depend on the mood of the moment.",
    },
    nuance: { none: "They handle concerns a little differently in some situations, but no one shows a clear direction." },
    example: "For example, the team might almost agree on its first hire while {L} still [has|have:L] doubts but [says|say:L] nothing. If those doubts come up weeks later, that can be quite a surprise for {R}.",
    topic: "how concerns get raised",
    nuanceHint: "An explicit question about objections before important decisions helps. Whoever tends to wait otherwise sometimes only speaks up later.",
  },
  AMB: {
    similar: {
      upper: "Open questions tend to make {all} of them uneasy. That can build on itself, especially early on when a lot is open anyway. It helps to write open questions down deliberately, with a date by which they should be settled.",
      lower: "Open questions tend not to make {all} of them uneasy. It just matters that important points still get settled at some point instead of running along forever.",
      none: "{All} feel similarly about open situations: some make them uneasy, others hardly at all.",
    },
    nuance: { none: "They feel a little differently about open situations at times, but no one shows a clear direction." },
    example: "For example, funding might still be open. {R} can hardly stop thinking about it; for {L} it's one open question among many. That says nothing yet about how they act, but it feels quite different to each of them.",
    topic: "how uneasy open questions make them",
    nuanceHint: "It's worth writing important open questions down briefly. What hardly bothers one person can occupy another for longer.",
  },
  ORG: {
    similar: {
      upper: "{All} would rather hold a steady course and change a plan only when a deviation matters. When things change quickly outside, the team needs a point where it deliberately says: now we replan.",
      lower: "{All} like to replan when things change and often have several things going at once. So they don't drift in different directions, a short shared look at priorities is worth it, say once a week.",
      none: "{All} handle plans similarly: sometimes they hold course, sometimes they adjust.",
    },
    nuance: { none: "They handle plans a little differently in some situations, but no one shows a clear direction." },
    topic: "how plans and priorities are handled",
    nuanceHint: "It makes sense to let the others know when someone replans. Whoever tends to hold course otherwise keeps working from the old plan.",
  },
};

/** Die Texte eines Bereichs fuer Team oder Begleitung: fuer die Begleitung die dritte Person, wo das Team angesprochen wird. */
/** Unter jedem Vorschlag zum Ausprobieren. */
export const TRY_NOTE = { de: "Probiert es ein paar Wochen aus und passt es dann an.", en: "Try it for a few weeks and then adjust it." } as const;

export function teamCopyFor(area: AreaKey, locale: "de" | "en", audience: "team" | "staff"): TeamCopyV5 {
  const base = (locale === "en" ? TEAM_V5_EN : TEAM_V5)[area];
  if (audience === "team") return base;
  const staff = (locale === "en" ? TEAM_V5_STAFF_EN : TEAM_V5_STAFF)[area];
  return {
    ...base,
    similar: staff.similar,
    nuance: { ...base.nuance, ...staff.nuance },
    opposite: { ...base.opposite, ...(staff.example ? { example: staff.example } : {}) },
    topic: staff.topic,
    nuanceHint: staff.nuanceHint,
  };
}

/**
 * Setzt Namen und Verbformen ein. Namen werden mit "und"/"and" verbunden;
 * [sing|plur:X] waehlt die Form nach der Zahl der Namen in Gruppe X.
 */
export function fillTeamText(
  text: string,
  groups: Partial<Record<"L" | "R" | "D" | "O" | "M", string[]>>,
  size: number,
  locale: "de" | "en",
) {
  const join = (names: string[]) => new Intl.ListFormat(locale === "en" ? "en" : "de", { type: "conjunction" }).format(names);
  return text
    .replace(/\[([^|\]]+)\|([^:\]]+):([LRDOM])\]/g, (_, sing: string, plur: string, g: "L" | "R" | "D" | "O" | "M") => ((groups[g]?.length ?? 1) > 1 ? plur : sing))
    .replace(/\{([LRDOM])\}/g, (_, g: "L" | "R" | "D" | "O" | "M") => join(groups[g] ?? []))
    .replace("{Alle}", size === 2 ? "Beide" : size === 3 ? "Alle drei" : size === 4 ? "Alle vier" : "Alle")
    .replace("{All}", size === 2 ? "Both" : size === 3 ? "All three" : size === 4 ? "All four" : "All")
    .replace("{alle}", size === 2 ? "beide" : "alle")
    .replace("{allen}", size === 2 ? "beiden" : "allen")
    .replace("{all}", size === 2 ? "both" : "all");
}

/**
 * Situationen der Fassung 5, kurz und neutral (seit 02.12.2026): Sie beschreiben nur die Lage, die Antwort sagt die Richtung.
 * Ohne "du" und "ihr", damit dieselbe Zeile im Einzelbericht und unter fremden Namen im Teamvergleich passt. Aeltere
 * Fassungen behalten ihre Beschriftungen (SITUATIONS in narrative.ts), weil dieselben Kuerzel dort andere Fragen meinen.
 */
export const SITUATIONS_V5: Record<string, string> = {
  "EVI-01": "eine Möglichkeit gefällt spontan am besten",
  "EVI-02": "der nächste Schritt hängt an einer unbelegten Annahme",
  "EVI-03": "nach einer Entscheidung sprechen neue Infos dagegen",
  "EVI-05": "jemand bringt einen nachvollziehbaren Gegenpunkt",
  "EVI-06": "zwei verlässliche Quellen widersprechen sich",
  "EXP-01": "ein erster Eindruck „Das kenne ich“ bei einem neuen Vorschlag",
  "EXP-02": "ein Plan überzeugt auf dem Papier, die Erfahrung lässt zögern",
  "EXP-03": "zwei gleich gute Möglichkeiten, eine kommt bekannt vor",
  "EXP-04": "ein Problem, das schon mehrfach vorkam",
  "EXP-06": "es fehlen Infos, aber das Thema ist vertraut",
  "EL-01": "zwei Wege ließen sich im Kleinen ausprobieren",
  "EL-02": "das Gespräch über zwei Ansätze kommt nicht weiter",
  "EL-04": "unklar, wie andere auf eine neue Idee reagieren",
  "EL-05": "ein erster Versuch bringt keine klare Antwort",
  "VOICE-01": "alle sind sich schon einig, aber ein Gegenpunkt fällt auf",
  "VOICE-02": "ein heikler Punkt könnte die Stimmung belasten",
  "VOICE-03": "ein schwieriges Thema wurde vertagt und nicht wieder aufgegriffen",
  "VOICE-04": "eine Entscheidung zeichnet sich ab, die man fachlich anders sieht",
  "VOICE-05": "die Runde will abschließen, ein Punkt ist noch nicht rund",
  "AMB-01": "widersprüchliche Rückmeldungen zu einer neuen Idee",
  "AMB-02": "mehrere Erklärungen, keine lässt sich gerade prüfen",
  "AMB-04": "jede neue Info macht das Bild verworrener",
  "AMB-05": "weiterarbeiten, obwohl eine wichtige Frage offen ist",
  "ORG-01": "vor einem größeren Vorhaben",
  "ORG-02": "eine Aufgabe über Wochen ohne feste Zwischentermine",
  "ORG-03": "mehrere wichtige Aufgaben gleichzeitig",
  "ORG-04": "eine Aufgabe dauert deutlich länger als gedacht",
  "ORG-07": "eine wichtige Anfrage mitten in konzentrierter Arbeit",
  "ORG-08": "mehrere kleine Dinge laufen anders als geplant",
};

export const SITUATIONS_V5_EN: Record<string, string> = {
  "EVI-01": "one option immediately appeals most",
  "EVI-02": "the next step rests on an unproven assumption",
  "EVI-03": "new information argues against a decision just made",
  "EVI-05": "someone raises a counterpoint that makes sense",
  "EVI-06": "two reliable sources contradict each other",
  "EXP-01": "a first “I know this” impression of a new proposal",
  "EXP-02": "a plan convinces on paper, but experience gives pause",
  "EXP-03": "two equally good options, one feels familiar",
  "EXP-04": "a problem that has come up several times before",
  "EXP-06": "information is missing, but the subject is familiar",
  "EL-01": "two paths could each be tried on a small scale",
  "EL-02": "the discussion about two approaches is stuck",
  "EL-04": "unclear how others will react to a new idea",
  "EL-05": "a first attempt gives no clear answer",
  "VOICE-01": "everyone already agrees, but a counterpoint comes up",
  "VOICE-02": "a sensitive point could strain the mood",
  "VOICE-03": "a difficult topic was postponed and never picked up again",
  "VOICE-04": "a decision is emerging that one sees differently on the merits",
  "VOICE-05": "the group wants to wrap up, one point isn't settled yet",
  "AMB-01": "contradictory feedback on a new idea",
  "AMB-02": "several explanations, none can be checked right now",
  "AMB-04": "every new piece of information makes the picture murkier",
  "AMB-05": "continuing while an important question is open",
  "ORG-01": "before a larger undertaking",
  "ORG-02": "a task over weeks without fixed checkpoints",
  "ORG-03": "several important tasks at once",
  "ORG-04": "a task takes much longer than expected",
  "ORG-07": "an important request in the middle of focused work",
  "ORG-08": "several small things go differently than planned",
};
