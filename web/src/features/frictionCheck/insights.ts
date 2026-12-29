import type { MapState, WorldKey } from "@/features/frictionCheck/content";

/**
 * Founder Friction Check – Kernaussagen, Forschung und Wenn-dann-Ausloeser (29.12.2026, mit Maria abgestimmt).
 *
 * Eine Kernaussage je Thema und Ursache (q1). Sie darf nur erscheinen, wenn sie zum beschriebenen Zustand passt:
 * Saetze, die ein Muster im Ablauf voraussetzen ("Du bist beschaeftigt", "Vorbereitung ist ein Versteck"), duerfen einen
 * echten Engpass (Rahmen) oder eine offene Richtung nie als Ausweichen umdeuten. Dafuer gibt es je Thema eine eigene
 * Fassung fuer "rahmen" und "unklar". Keine Wertung der Person, keine Typen, keine Zahlen ueber Menschen.
 *
 * Forschung: jede Angabe am 29.12.2026 nachgeschlagen (Quellen in der Tafel "Alle Kernaussagen").
 */

export type Insight = { head: string; body: string };
/** fits: nur bei diesen Zustaenden. Fehlt fits, passt die Aussage immer. */
export type CauseInsight = Insight & { fits?: MapState[]; research?: Research };
export type Research = { text: string; source: string };

type WorldInsights = {
  research: Research;
  /** Wenn bei der Ursache "Etwas anderes" gewaehlt wurde. */
  general: CauseInsight;
  rahmen: Insight;
  unklar: Insight;
  causes: Record<string, CauseInsight>;
};

const ABLAUF: MapState[] = ["reibung"];
const MIT_PERSON: MapState[] = ["reibung", "unklar", "klar"];

export const INSIGHTS: Record<WorldKey, WorldInsights> = {
  identity: {
    research: { text: "Sich vor einer heiklen Situation kurz bewusst zu machen, was einem wichtig ist und was man kann, macht in vielen Studien gelassener gegenüber Kritik und offener für Neues.", source: "Cohen & Sherman, 2014" },
    general: { head: "Dein Platz entsteht nicht im Kopf. Er entsteht, während du ihn ausprobierst.", body: "Kaum jemand weiß vor dem Gründen genau, welche Rolle passt. Das klärt sich in kleinen Versuchen, nicht durch langes Nachdenken." },
    rahmen: { head: "Was dir noch fehlt, lässt sich holen. Was du schon mitbringst, bleibt.", body: "Eine fehlende Erfahrung ist kein Urteil über dich, sondern ein Baustein mit Adresse: lernen, üben oder mit einer Person teilen, die das schon kann." },
    unklar: { head: "Welche Rolle zu dir passt, findest du eher beim Tun als beim Grübeln.", body: "Ausprobieren, merken, was Energie gibt und was nicht: So wird aus einer vagen Ahnung Schritt für Schritt ein Platz." },
    causes: {
      b1_q1_anerkennen: { head: "Was dir leichtfällt, hältst du für selbstverständlich. Andere nicht.", body: "Die eigenen Stärken sieht man am schlechtesten, weil sie sich nicht nach Arbeit anfühlen. Sie zählen trotzdem." },
      b1_q1_faehigkeit: { head: "Ein fehlender Baustein ist kein Urteil über dich.", body: "Er ist eine Aufgabe. Und Aufgaben lassen sich lernen, üben oder mit einer Person teilen, die das schon kann." },
      b1_q1_richtung: { head: "Schwer zu sagen, wofür du stehst, solange du noch suchst, wohin du willst.", body: "Das ist die ehrliche Reihenfolge: erst die Richtung, dann die Worte dafür." },
      b1_q1_feedback: { head: "Andere sehen in deiner Arbeit Muster, die du von innen nicht sehen kannst.", body: "Ein ehrlicher Blick von außen ist kein Urteil. Eher ein Spiegel mit etwas mehr Abstand." },
    },
  },
  courage: {
    research: { text: "Menschen unterschätzen deutlich, wie oft andere auf eine direkte Bitte Ja sagen – in den Studien teils um die Hälfte.", source: "Flynn & Lake, 2008" },
    general: { head: "Sichtbar werden fühlt sich nie ganz fertig an. Das gehört dazu.", body: "Wer wartet, bis es sich rund anfühlt, wartet meistens zu lange. Rund wird es oft erst dadurch, dass andere es sehen.", fits: ABLAUF },
    rahmen: { head: "Bewusst abzuwarten ist keine Ausrede, sondern eine Entscheidung.", body: "Wichtig ist nur, dass sie eine bleibt: Was genau müsste da sein, damit du den ersten Kontakt machst?" },
    unklar: { head: "Bevor du sichtbar wirst, darfst du wissen, für wen.", body: "Wen du erreichen willst und was du anbietest, ist keine Nebensache. Es ist der eigentliche erste Schritt." },
    causes: {
      b2_q1_nein: { head: "Solange du noch feilst, kann niemand Nein sagen.", body: "Genau das macht das Feilen so angenehm – und so teuer. Ein Nein heißt fast nie „Nein zu dir“, sondern meistens „jetzt nicht“ oder „nicht für mich“.", fits: ABLAUF },
      b2_q1_frage: { head: "Du musst nicht alles wissen. Nur ehrlich sagen, was du noch nicht weißt.", body: "„Gute Frage, da melde ich mich“ wirkt meist souveräner als eine schnelle, wacklige Antwort." },
      b2_q1_preis: { head: "Dein Preis ist keine Bitte. Er ist eine Information.", body: "Unangenehm wird er vor allem, wenn du ihn selbst noch nicht begründen kannst. Ein Satz Begründung macht oft den ganzen Unterschied." },
      b2_q1_kontakte: { head: "Mut hilft wenig, wenn noch offen ist, wen du ansprechen willst.", body: "Hier bremst nicht die Angst, sondern die Landkarte. Drei konkrete Namen bringen mehr als ein großer Anlauf." },
      b2_q1_angebot: { head: "Ein Angebot wird nicht im Kopf klar, sondern im Gespräch.", body: "Es muss nicht fertig sein. Es braucht nur einen Kern, den jemand in einem Satz verstehen und weitererzählen kann." },
    },
  },
  action: {
    research: { text: "Wir schieben selten die Arbeit auf, sondern das unangenehme Gefühl, das an ihr hängt. Kurzfristig fühlt sich Ausweichen besser an, langfristig wird die Aufgabe schwerer.", source: "Sirois & Pychyl, 2013" },
    general: { head: "Der erste Griff ist fast immer zu groß.", body: "Wenn etwas liegen bleibt, hilft selten mehr Disziplin. Meistens hilft ein kleinerer Anfang.", fits: ABLAUF },
    rahmen: { head: "Wenn wirklich Zeit oder Kraft fehlen, hilft kein Antreiben.", body: "Dann ist die ehrliche Frage nicht „Wie schaffe ich mehr?“, sondern „Was lasse ich weg, damit das Wichtige Platz hat?“" },
    unklar: { head: "Viel zu tun ist leichter, als zu wissen, was zählt.", body: "Solange die wichtigste Aufgabe nicht feststeht, fühlt sich alles gleich dringend an. Sie zu benennen ist schon echte Arbeit." },
    causes: {
      b3_q1_start: { head: "Die Aufgabe ist nicht zu schwer. Ihr Anfang ist zu unscharf.", body: "Solange unklar ist, wo du einsteigst, fühlt sich alles gleich groß an. Ein konkreter erster Handgriff nimmt viel Gewicht raus.", fits: ABLAUF },
      b3_q1_ausgang: { head: "Du bist nicht faul. Du bist beschäftigt.", body: "Liegen bleibt genau die eine Aufgabe, bei der jemand reagieren könnte. Oft weicht man nicht der Arbeit aus, sondern dem Urteil anderer.", fits: ABLAUF },
      b3_q1_vorbereiten: { head: "Vorbereitung ist das bequemste Versteck, das es gibt.", body: "Sie fühlt sich produktiv an und hält trotzdem auf Abstand. Irgendwann bringt nur noch der echte Versuch etwas Neues.", fits: ABLAUF },
      b3_q1_zeitblock: { head: "Wichtiges verliert gegen Dringendes. Jeden Tag.", body: "Das liegt nicht an dir, Dringendes ist einfach lauter. Ohne geschützten Termin hat die wichtige Aufgabe kaum eine Chance." },
      b3_q1_sinn: { head: "Schwer, Kraft in etwas zu stecken, von dem du nicht weißt, ob es zählt.", body: "Dann ist die erste Aufgabe nicht das Tun, sondern die Klärung: Bleibt sie, oder darf sie gehen?" },
    },
  },
  cofounder: {
    research: { text: "Noam Wasserman hat fast 10.000 Gründende untersucht. Ein Muster: Die heikelsten Fragen – Rollen, Anteile, Erwartungen – werden am Anfang oft aus dem Bauch heraus entschieden und holen Teams später ein.", source: "Wasserman, 2012" },
    general: { head: "Ein gutes Gefühl miteinander ist ein Anfang. Eine Absprache ist es noch nicht.", body: "Die meisten Unterschiede zeigen sich erst, wenn es konkret wird. Je früher ihr sie anseht, desto leichter sind sie.", fits: MIT_PERSON },
    rahmen: { head: "Die richtige Person findet man selten zufällig.", body: "Je klarer du weißt, mit welcher Art Mensch du arbeiten willst, desto eher erkennst du sie, wenn sie dir begegnet." },
    unklar: { head: "Erst wenn du weißt, wie du arbeiten willst, weißt du, mit wem.", body: "Wie viel Nähe, wie viel Tempo, wer entscheidet: Diese Fragen für dich zu klären ist die beste Vorbereitung auf jedes Gespräch." },
    causes: {
      b4_q1_zeit: { head: "„Voller Einsatz“ heißt für jede Person etwas anderes.", body: "Für die eine sind das 25 Stunden, für die andere 55. Solange niemand Zahlen nennt, glauben beide, sie meinen dasselbe.", fits: MIT_PERSON },
      b4_q1_werte: { head: "Ihr wart euch einig. Über Worte.", body: "„Wachsen“, „Qualität“, „Vollgas“: Dieselben Worte können für zwei Menschen ganz Verschiedenes heißen. Das ist kein Warnsignal, sondern der normale Anfang einer Klärung.", fits: ABLAUF },
      b4_q1_aufgaben: { head: "Sympathie verteilt keine Aufgaben.", body: "Wer was verantwortet – und wer etwas lieber nicht macht –, klärt sich nicht von allein, nur weil ihr euch gut versteht.", fits: MIT_PERSON },
      b4_q1_geld: { head: "Wie viel Risiko jemand tragen kann, hängt am Leben, nicht am Mut.", body: "Kredit, Kinder, Erspartes: Unterschiedliche Lebenslagen sind normal. Schwierig wird es erst, wenn niemand darüber spricht." },
      b4_q1_entscheid: { head: "Die beste Zeit für eine Streitregel ist, bevor ihr streitet.", body: "Gerade bei 50/50 lohnt es sich, jetzt festzulegen, was passiert, wenn ihr euch nicht einig werdet. Jetzt ist es noch leicht.", fits: MIT_PERSON },
      b4_q1_test: { head: "Ob ihr zusammen könnt, zeigt sich beim Arbeiten, nicht beim Reden.", body: "Eine kleine gemeinsame Aufgabe mit Frist sagt mehr als drei gute Gespräche.", fits: MIT_PERSON },
    },
  },
  team: {
    research: { text: "Die neueste große Auswertung zeigt: Ungeklärte Konflikte kosten Teams fast immer Leistung – egal, ob es um die Sache, die Beziehung, Abläufe oder Status geht. Am wenigsten schadet Streit über die Sache, solange er nicht ins Persönliche rutscht.", source: "Yuan, Yin & Sun, 2026; De Wit, Greer & Jehn, 2012" },
    general: { head: "Ein Thema, das immer wiederkommt, ist nicht gelöst. Nur vertagt.", body: "Das ist kein Zeichen für ein schlechtes Team. Eher ein Hinweis, dass etwas Wichtiges noch keinen Platz gefunden hat.", fits: ABLAUF },
    rahmen: { head: "Verantwortung ohne Befugnis ist ein Konstruktionsfehler, kein persönliches Versagen.", body: "Dann hilft kein größerer Einsatz, sondern eine klare Antwort auf die Frage, wer was entscheiden darf." },
    unklar: { head: "Erst wenn klar ist, worum es geht, lässt sich darüber reden.", body: "Sachfrage, Ablauf oder Umgang miteinander: Das auseinanderzuhalten bringt oft schon die halbe Entlastung." },
    causes: {
      b5_q1_entscheid: { head: "Ihr diskutiert nicht zu viel. Es fehlt das letzte Wort.", body: "Wenn niemand weiß, wer am Ende entscheidet, fängt jede Runde wieder von vorn an." },
      b5_q1_aufgaben: { head: "Manchmal ist der Streit gar kein Streit, sondern zu viel Last auf einer Schulter.", body: "Dann hilft kein besserer Ton, sondern eine ehrlichere Verteilung." },
      b5_q1_gehoert: { head: "Ein Thema kommt so lange zurück, bis sich jemand gehört fühlt.", body: "Eine Sachlösung reicht dann nicht. Erst wenn das Anliegen dahinter ausgesprochen ist, kann es zur Ruhe kommen." },
      b5_q1_regel: { head: "Gute Vorsätze verpuffen. Kleine Regeln bleiben.", body: "Eine einmalige Absprache hält selten den Alltag aus. Eine feste, kleine Regel schon." },
      b5_q1_respekt: { head: "Wenn es persönlich wird, geht Schutz vor Klärung.", body: "Du musst so ein Gespräch nicht allein führen. Erst einmal zählt, dass du dich sicher fühlst und dir Unterstützung holst." },
    },
  },
  decision: {
    research: { text: "Wenn eine Entscheidung schwerfällt, bleiben Menschen auffällig oft beim Bisherigen, einfach weil es das Bisherige ist. Abwarten fühlt sich sicherer an, ist aber auch eine Wahl.", source: "Samuelson & Zeckhauser, 1988; Anderson, 2003" },
    general: { head: "Eine Entscheidung wird nicht leichter, je länger du sie mit dir trägst.", body: "Meistens fehlt nicht noch mehr Nachdenken, sondern ein Kriterium, an dem du dich festhalten kannst.", fits: ABLAUF },
    rahmen: { head: "Manchmal fehlt nicht der Mut zur Entscheidung, sondern eine Information.", body: "Dann ist der nächste Schritt klar: genau diese eine Lücke schließen – und nicht noch zehn weitere suchen." },
    unklar: { head: "Eine Entscheidung, die du nicht benennen kannst, kannst du auch nicht treffen.", body: "Sie in einem Satz aufzuschreiben klingt banal. Oft ist es genau der Moment, in dem sich der Nebel lichtet." },
    causes: {
      b6_q1_ausgang: { head: "Die meisten Entscheidungen sind weniger endgültig, als sie sich anfühlen.", body: "Viele lassen sich testen, in Schritte teilen oder später korrigieren. Das nimmt ihnen viel von ihrem Gewicht." },
      b6_q1_muehe: { head: "Was du schon investiert hast, bekommst du nicht zurück. Egal, wie du dich entscheidest.", research: { text: "Was schon investiert ist, lenkt Entscheidungen stärker, als es sollte: In einem bekannten Experiment gingen Menschen, die den vollen Preis für ein Theater-Abo bezahlt hatten, häufiger hin als Menschen mit Rabatt – obwohl das Geld in beiden Fällen längst ausgegeben war.", source: "Arkes & Blumer, 1985" }, body: "Das klingt hart, entlastet aber: Für morgen zählt nur, was ab jetzt den größten Unterschied macht." },
      b6_q1_rat: { head: "Widersprüchliche Ratschläge zeigen vor allem: Es gibt mehrere gute Wege.", body: "Am Ende zählt, welches Kriterium dir wichtig ist. Das kann dir niemand abnehmen – und das ist auch gut so." },
      b6_q1_daten: { head: "Nicht jede Unsicherheit lässt sich wegrechnen.", body: "Aber meistens gibt es die eine Zahl oder Reaktion, die deine Entscheidung wirklich kippen würde. Die reicht." },
      b6_q1_zustaendig: { head: "Eine Entscheidung, für die niemand zuständig ist, trifft auch niemand.", body: "Dann ist die erste Frage nicht „was?“, sondern „wer?“. Danach geht es oft erstaunlich schnell." },
      b6_q1_alt: { head: "Ja oder Nein ist selten die ganze Auswahl.", body: "Sobald eine dritte, kleinere Option auf dem Tisch liegt, löst sich der Knoten oft von selbst." },
    },
  },
  resilience: {
    research: { text: "Wer in der freien Zeit gedanklich wirklich abschalten kann, verkraftet Belastung besser. Das zeigt die Forschung zum Abschalten von der Arbeit seit vielen Jahren.", source: "Sonnentag & Fritz, 2015" },
    general: { head: "Deine Kraft gehört zum Kapital deines Unternehmens.", body: "Vielleicht ist sie sogar das wichtigste Kapital. Sorgsam damit umzugehen ist kein Luxus, sondern Teil der Arbeit." },
    rahmen: { head: "Wenn die Last größer ist als deine Mittel, liegt es nicht an deiner Haltung.", body: "Dann braucht es Entlastung von außen oder weniger auf dem Tisch – nicht noch mehr Durchhalten." },
    unklar: { head: "Bevor du etwas abgibst, musst du sehen, was alles auf dem Tisch liegt.", body: "Einmal alles aufschreiben, was gerade an dir hängt, schafft oft schon Luft, weil es plötzlich sortierbar wird." },
    causes: {
      b7_q1_abgeben: { head: "Nicht alles, was wichtig ist, muss über deinen Tisch.", body: "Abgeben fühlt sich anfangs nach Kontrollverlust an. Oft ist es der erste Schritt, wieder Luft zu bekommen." },
      b7_q1_grenze: { head: "Arbeit hört nicht auf, wenn sie fertig ist. Sondern wenn du aufhörst.", body: "Beim Gründen kommt kein Feierabend von außen. Ohne Grenze zieht sich die Arbeit so weit, wie es irgendwie geht.", fits: ["reibung", "unklar", "klar"] },
      b7_q1_engpass: { head: "Manchmal braucht es keine neue Gewohnheit, sondern einfach Hilfe.", body: "Für einen konkreten Engpass, für ein paar Wochen. Das ist keine Schwäche, sondern vernünftige Planung." },
      b7_q1_entscheid: { head: "Offene Entscheidungen kosten Kraft, auch wenn du gar nicht an ihnen arbeitest.", body: "Jede halb offene Baustelle läuft im Hintergrund mit. Eine davon zu schließen entlastet oft mehr als eine freie Stunde." },
      b7_q1_gespraech: { head: "Was im Kopf kreist, wird größer. Was ausgesprochen ist, wird sortierbar.", body: "Du musst die Lösung nicht allein finden. Manchmal reicht ein Gespräch, um wieder klarer zu sehen." },
    },
  },
  leadership: {
    research: { text: "Eine Auswertung von über hundert Stichproben zeigt: Wo Führung Verantwortung wirklich überträgt, arbeiten Menschen besser und kreativer – vor allem, weil Vertrauen wächst.", source: "Lee, Willis & Tian, 2018" },
    general: { head: "Abgegeben ist eine Aufgabe erst, wenn sie nicht zurückkommt.", body: "Delegieren heißt nicht, Arbeit weiterzureichen. Es heißt, Verantwortung mitsamt Spielraum zu übergeben." },
    rahmen: { head: "Eine Übergabe ohne Zeit, Wissen oder Befugnis kann nicht gelingen.", body: "Das liegt dann weder an der anderen Person noch an dir, sondern an dem, was beim Übergeben noch fehlt." },
    unklar: { head: "Wo alle ein bisschen verantwortlich sind, ist es am Ende niemand.", body: "Eine Person, ein Ergebnis, ein Datum: Mehr braucht es oft nicht, damit aus „irgendwer“ ein klares „du“ wird." },
    causes: {
      b8_q1_kontrolle: { head: "Wer das Wie kontrolliert, bekommt Kopien. Wer das Ergebnis klärt, bekommt Mitdenkende.", body: "Qualität schützen zu wollen ist verständlich. Sie lässt sich nur besser über klare Ergebnisse sichern als über enge Kontrolle.", fits: ABLAUF },
      b8_q1_erlaubnis: { head: "Viele Rückfragen heißen meistens: Der Spielraum ist nicht klar.", body: "Selten liegt es an fehlender Initiative. Eine klar benannte Grenze – „bis hier entscheidest du allein“ – macht beide freier." },
      b8_q1_kriterien: { head: "Solange „gut“ für euch Verschiedenes heißt, ist Nacharbeit vorprogrammiert.", body: "Ein gemeinsames Bild davon, wann etwas fertig ist, spart mehr Zeit als jede Kontrolle." },
      b8_q1_ressourcen: { head: "Verantwortung ohne Zeit, Zugang oder Werkzeug ist eine Falle.", body: "Und zwar für beide Seiten. Erst die Ressource, dann die Übergabe." },
      b8_q1_vertrauen: { head: "Vertrauen wächst nicht durchs Warten.", body: "Es wächst an kleinen, überschaubaren Übergaben, die gut ausgehen. Eine reicht für den Anfang." },
    },
  },
};

/** Steht im Ergebnis immer neben dem Wenn-dann-Plan. */
export const PLAN_RESEARCH: Research = {
  text: "Wenn-dann-Pläne wirken: Eine Auswertung von 94 unabhängigen Tests zeigt, dass Vorhaben deutlich öfter umgesetzt werden, wenn vorher feststeht, wann und wodurch der erste Schritt ausgelöst wird.",
  source: "Gollwitzer & Sheeran, 2006",
};

/** Marias Satz neben ihrem Foto – wörtlich, nur mit ihr ändern. */
export const FOUNDER_QUOTE = {
  text: "Wer wir sein könnten, werden wir nicht durch große Vorsätze, sondern durch die kleinen Dinge, die wir umsetzen.",
  name: "Maria Schulz",
  role: "Gründerin von Made2Found",
};

/**
 * Wenn-dann: Manche Schritte (q2) gehoeren zu bestimmten Ursachen (q1). Passt die Ursache nicht, ersetzt ein neutraler
 * Ausloeser den Wenn-Teil – sonst entstehen Saetze wie "Wenn mir Kontakte fehlen, dann spreche ich meinen Preis laut aus".
 * Nicht aufgefuehrte Schritte passen zu jeder Ursache.
 */
export const PLAN_PAIRS: Record<string, string[]> = {
  b1_q2_baustein: ["b1_q1_faehigkeit", "b1_q1_offen"],
  b2_q2_gespraech: ["b2_q1_nein", "b2_q1_frage", "b2_q1_preis", "b2_q1_angebot", "b2_q1_offen"],
  b2_q2_frage: ["b2_q1_nein", "b2_q1_frage", "b2_q1_preis", "b2_q1_angebot", "b2_q1_offen"],
  b2_q2_preis: ["b2_q1_preis"],
  b2_q2_info: ["b2_q1_kontakte", "b2_q1_angebot"],
  b3_q2_15min: ["b3_q1_start", "b3_q1_ausgang", "b3_q1_vorbereiten", "b3_q1_offen"],
  b3_q2_frage: ["b3_q1_start", "b3_q1_ausgang", "b3_q1_sinn", "b3_q1_offen"],
  b3_q2_version: ["b3_q1_start", "b3_q1_ausgang", "b3_q1_vorbereiten", "b3_q1_offen"],
  b3_q2_hilfe: ["b3_q1_start", "b3_q1_ausgang", "b3_q1_zeitblock", "b3_q1_offen"],
  b3_q2_prio: ["b3_q1_zeitblock", "b3_q1_sinn", "b3_q1_offen"],
  b4_q2_suchen: [],
  b6_q2_zahl: ["b6_q1_ausgang", "b6_q1_muehe", "b6_q1_daten", "b6_q1_offen"],
  b6_q2_option: ["b6_q1_ausgang", "b6_q1_alt", "b6_q1_offen"],
  b7_q2_streichen: ["b7_q1_abgeben", "b7_q1_entscheid", "b7_q1_offen"],
  b7_q2_hilfe: ["b7_q1_abgeben", "b7_q1_engpass", "b7_q1_gespraech", "b7_q1_offen"],
  b8_q2_ressource: ["b8_q1_ressourcen", "b8_q1_offen"],
};

/** Neutraler Ausloeser je Thema: klein, ohne Satzzeichen am Ende (wird in "Wenn …, dann …" eingesetzt). */
export const NEUTRAL_WENN: Record<WorldKey, string> = {
  identity: "ich das nächste Mal von meinem Vorhaben erzähle",
  courage: "ich mich das nächste Mal an diese Nachricht setze",
  action: "mein nächster Arbeitsblock für diese Aufgabe beginnt",
  cofounder: "ich mir das nächste Mal Zeit für dieses Thema nehme",
  team: "das Thema das nächste Mal auftaucht",
  decision: "ich mir das nächste Mal Zeit für diese Entscheidung nehme",
  resilience: "ich das nächste Mal meine Woche plane",
  leadership: "ich das nächste Mal eine Aufgabe übergebe",
};
