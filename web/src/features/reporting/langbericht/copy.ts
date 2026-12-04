import type { AreaKey } from "@/features/reporting/workstyle/model";

/**
 * Fragen zum Nachdenken je Arbeitsweise-Bereich im Langbericht (Align-Berichte 11/2026).
 *
 * Zwei je Bereich, bewusst fuer JEDE Lage geschrieben: Sie setzen weder eine Richtung voraus noch bewerten sie eine. Sie sind
 * Einladungen zum Nachdenken und zum Gespraech, keine Diagnose. Kein "du solltest", keine Folgerung ueber andere.
 */
export const REFLECTION: Record<"de" | "en", Record<AreaKey, [string, string]>> = {
  de: {
    EVI: [
      "Welche Entscheidung im letzten Monat hättest du gern früher noch einmal angesehen, und welche besser stehen gelassen?",
      "Woran würdest du merken, dass noch einmal hinschauen nur noch Zeit kostet?",
    ],
    EXP: [
      "In welchen Situationen hat dir deine Erfahrung zuletzt geholfen, und wann hat sie dich auf eine alte Lösung festgelegt?",
      "Wen im Team könntest du bitten, dir ein Gegenbild zu deiner Erfahrung zu geben?",
    ],
    EL: [
      "Was würdest du diese Woche einfach ausprobieren, und was solltest du zuerst klären?",
      "Wie klein muss ein Versuch sein, damit er sich für dich und dein Team gut anfühlt?",
    ],
    VOICE: [
      "Was hast du zuletzt nicht gesagt, obwohl es dir wichtig war, und was hat dich zurückgehalten?",
      "Wie kann dein Team es dir leicht machen, einen Einwand früh zu nennen?",
    ],
    AMB: [
      "Welche offene Frage beschäftigt dich gerade am meisten, und was würde sie kleiner machen?",
      "Was hilft dir, mit Unklarem zu arbeiten, ohne zu früh zu entscheiden?",
    ],
    ORG: [
      "Woran merkst du, dass du einen Plan anpassen solltest, und woran, dass du ihn halten solltest?",
      "Wie sagst du deinem Team Bescheid, wenn du umplanst?",
    ],
  },
  en: {
    EVI: [
      "Which decision in the last month would you have liked to look at again sooner, and which would have been better left alone?",
      "How would you notice that looking again only costs time?",
    ],
    EXP: [
      "When did your experience help you most recently, and when did it tie you to an old solution?",
      "Who in the team could you ask for a counter-picture to your experience?",
    ],
    EL: [
      "What would you simply try this week, and what should you clarify first?",
      "How small does an experiment have to be to feel right for you and your team?",
    ],
    VOICE: [
      "What did you recently not say although it mattered to you, and what held you back?",
      "How can your team make it easy for you to raise an objection early?",
    ],
    AMB: [
      "Which open question occupies you most right now, and what would make it smaller?",
      "What helps you work with the unclear without deciding too early?",
    ],
    ORG: [
      "How do you notice that you should adjust a plan, and how that you should hold it?",
      "How do you let your team know when you re-plan?",
    ],
  },
};

/**
 * „Auf einen Blick“ im ausfuehrlichen Ich-Bericht (Paket 1, abgenommen am 04.12.2026: https://claude.ai/artifact/MMcyMo8reQAeJWimvceHiP):
 * je Bereich EIN Satz, der die Richtung sagt, mit fettem Anfang (lead) und Fortsetzung (text) - wie bei den Emotionalen Kompetenzen.
 * upper/lower = die beiden Pole wie in ICH_V5, middle nur fuer die Bereiche mit Mitte (Erfahrung, Unklarheit), mixed = je nach Situation.
 * Unklarheit beschreibt Empfinden, kein Handeln.
 */
type GlanceLine = [lead: string, text: string];
export type IchGlance = { upper: GlanceLine; lower: GlanceLine; mixed: GlanceLine; middle?: GlanceLine };
export const ICH_GLANCE: Record<"de" | "en", Record<AreaKey, IchGlance>> = {
  de: {
    EVI: {
      upper: ["Bei Entscheidungen", "schaust du lieber noch einmal genauer hin, vorher und auch dann, wenn danach etwas Neues auftaucht."],
      lower: ["Wenn eine Entscheidung steht,", "lässt du sie meistens stehen und machst weiter."],
      mixed: ["Bei Entscheidungen", "schaust du mal noch einmal genauer hin, mal lässt du sie einfach stehen."],
    },
    EXP: {
      upper: ["Was du schon erlebt hast,", "prägt dein Urteil ziemlich stark."],
      lower: ["Frühere Erfahrungen", "spielen bei dir eher eine Nebenrolle; du schaust lieber, wie es jetzt ist."],
      middle: ["Frühere Erfahrungen", "zählen bei dir mit, geben aber selten allein den Ausschlag."],
      mixed: ["Wie viel deine Erfahrung zählt,", "hängt bei dir stark von der Situation ab."],
    },
    EL: {
      upper: ["Wenn sich etwas testen lässt,", "probierst du es lieber im Kleinen aus, als länger darüber zu reden."],
      lower: ["Bevor du etwas ausprobierst,", "klärst du lieber erst, was dabei herauskommen soll."],
      mixed: ["Ob du erst ausprobierst oder erst klärst,", "entscheidest du von Fall zu Fall."],
    },
    VOICE: {
      upper: ["Wenn dir ein Einwand einfällt,", "sprichst du ihn gleich an, auch wenn die Runde schon einig ist."],
      lower: ["Wenn dir ein Einwand einfällt,", "wartest du eher erst mal ab, gerade wenn die Runde schon einig ist."],
      mixed: ["Einwände", "sprichst du mal gleich an, mal wartest du erst ab."],
    },
    AMB: {
      upper: ["Offene Fragen", "machen dich ziemlich unruhig, vor allem, wenn sie wichtig sind."],
      lower: ["Offene Fragen", "bringen dich nicht so schnell aus der Ruhe."],
      middle: ["Offene Fragen", "beschäftigen dich, ohne dich groß aus der Ruhe zu bringen."],
      mixed: ["Wie sehr dich offene Fragen beschäftigen,", "hängt bei dir von der Situation ab."],
    },
    ORG: {
      upper: ["Wenn sich etwas ändert,", "hältst du lieber Kurs und machst erst die laufende Arbeit fertig."],
      lower: ["Wenn sich etwas ändert,", "passt du deinen Plan schnell an."],
      mixed: ["Ob du Kurs hältst oder umplanst,", "hängt bei dir davon ab, worum es gerade geht."],
    },
  },
  en: {
    EVI: {
      upper: ["With decisions,", "you prefer to take another close look, beforehand and also when something new turns up afterwards."],
      lower: ["Once a decision stands,", "you usually let it stand and carry on."],
      mixed: ["With decisions,", "you sometimes take another close look and sometimes simply let them stand."],
    },
    EXP: {
      upper: ["What you have already been through", "shapes your judgement quite strongly."],
      lower: ["Past experience", "plays a minor role for you; you would rather look at how things are now."],
      middle: ["Past experience", "counts for you, but rarely tips the balance on its own."],
      mixed: ["How much your experience counts", "depends a lot on the situation."],
    },
    EL: {
      upper: ["When something can be tested,", "you would rather try it on a small scale than keep talking about it."],
      lower: ["Before you try something,", "you prefer to clarify first what it should show."],
      mixed: ["Whether you try first or clarify first", "you decide case by case."],
    },
    VOICE: {
      upper: ["When an objection occurs to you,", "you raise it straight away, even when the group already agrees."],
      lower: ["When an objection occurs to you,", "you tend to wait first, especially when the group already agrees."],
      mixed: ["Objections", "you sometimes raise straight away and sometimes hold back first."],
    },
    AMB: {
      upper: ["Open questions", "make you fairly restless, especially when they matter."],
      lower: ["Open questions", "don't unsettle you easily."],
      middle: ["Open questions", "stay on your mind without really unsettling you."],
      mixed: ["How much open questions weigh on you", "depends on the situation."],
    },
    ORG: {
      upper: ["When something changes,", "you prefer to hold course and finish the work in hand first."],
      lower: ["When something changes,", "you adjust your plan quickly."],
      mixed: ["Whether you hold course or replan", "depends on what is at stake."],
    },
  },
};

/**
 * Kapitel „Im Miteinander (Emotionale Kompetenzen)“ in beiden ausfuehrlichen Berichten (Paket 2, abgenommen am 04.12.2026:
 * https://claude.ai/artifact/2LBvWDVwykgYyn3oNQBgri). Zuerst, was jemand gut einbringt (mit einem Satz fuer den Alltag), dann
 * „Wenn es schwierig wird“. Vertrauen und Erholung stehen hier nie (nur im eigenen Bericht), die Fassung fuer Begleitung und
 * Programme bekommt das Kapitel nicht. Die Staerke-Saetze der Wege kommen aus messages (emotional.report.families.*.strength).
 */
type Phrase = [singular: string, plural: string, rest: string];
type EcWay = "verstehen" | "ansprechen" | "struktur" | "abstand" | "behaupten" | "ausgleichen" | "laufen";
export type EcLbCopy = {
  title: string;
  subtitle: string;
  beta: string;
  ichLead: string;
  teamLead: string;
  base: string;
  you: string;
  strengthsIch: string;
  strengthsTeam: string;
  hard: string;
  arc: string;
  fullIch: string;
  fullTeam: string;
  talk: string;
  more: string;
  open: string;
  openCta: string;
  started: string;
  startedCta: string;
  waiting: string;
  waitingCta: string;
  /** Staerken aus Aussagen und Haeufigkeiten: was jemand selbst beschreibt, mit einem Satz fuer den Alltag. */
  strengths: Record<"steady" | "rebound" | "praise" | "askImpact" | "ownShare", { text: string; use: string }>;
  /** Je Weg, den jemand oft waehlt: wie man die Staerke im Alltag nutzt. */
  wayUse: Record<EcWay, string>;
  /** Team: Satz mit **fett** und {names}/{verb}, Verb im Singular/Plural ("Ruhe reinbringen kann/koennen …"). */
  steady: { template: string; singular: string; plural: string };
  /** Team: "**{names}** {verb}, {so}." */
  wayLine: string;
  /** Stimmung im Team ohne den Ruhe-Halbsatz, wenn „Ruhe reinbringen“ schon bei den Stärken steht (Maria, 04.12.2026). */
  unsShort: { caught: string; calm: string };
  /** Team: "Ben spricht oft offen an, so staut sich wenig auf …" - Verb im Singular/Plural und der Satz mit "so". */
  wayOften: Record<EcWay, [singular: string, plural: string]>;
  waySo: Record<EcWay, string>;
  /** Team, „Wenn es schwierig wird“: fetter Anfang je Bereich und Halbsatz je Weg. */
  leads: Record<"WAHR" | "REG" | "KON" | "FB" | "REF", string>;
  phrases: Record<"WAHR" | "REG" | "KON" | "FB", Record<EcWay | "mixed", Phrase>> & { REF: Record<"selbst" | "aussen" | "ausgleichen" | "mixed", Phrase> };
  all: Record<2 | 3 | 4, string>;
  and: string;
};

export const EC_LB: Record<"de" | "en", EcLbCopy> = {
  de: {
    title: "Im Miteinander",
    subtitle: "Emotionale Kompetenzen",
    beta: "Beta",
    ichLead: "Was du im Miteinander gut einbringst und wie du mit Druck, Konflikten und der Stimmung im Team umgehst, aus deinen Antworten auf kurze Szenarien und auf Fragen zu den letzten Monaten.",
    teamLead: "Was ihr im Miteinander gut einbringt und wie ihr mit Druck, Konflikten und der Stimmung im Team umgeht.",
    base: "Grundlage sind die Angaben von {names}.",
    you: "dir",
    strengthsIch: "Was du gut einbringst",
    strengthsTeam: "Was ihr gut einbringt",
    hard: "Wenn es schwierig wird",
    arc: "Dein Bogen in schwierigen Situationen",
    fullIch: "Den ganzen Bericht ansehen →",
    fullTeam: "Eure ganze Teamansicht →",
    talk: "Worüber ihr sprechen könnt",
    more: "Mehr in Kapitel {n}.",
    open: "Diesen Teil hast du noch nicht gemacht. Er ist freiwillig und dauert etwa 20 bis 25 Minuten.",
    openCta: "Fragen beantworten →",
    started: "Du hast angefangen, deine Antworten sind gespeichert.",
    startedCta: "Weitermachen →",
    waiting: "Hier steht, wie ihr im Miteinander vorgeht, sobald mindestens zwei von euch ihre Angaben geteilt haben.",
    waitingCta: "Was du teilst, legst du hier fest →",
    strengths: {
      steady: { text: "Du bringst in unsicheren Phasen Ruhe rein, ohne schönzureden.", use: "Wenn eine Finanzierung wackelt oder ein Kunde abspringt, kann genau das deine Rolle im Team sein." },
      rebound: { text: "Nach Rückschlägen findest du wieder ins Handeln.", use: "Nach einer Absage kannst du den anderen helfen, den nächsten Schritt zu sehen." },
      praise: { text: "Du sagst anderen konkret, was sie gut gemacht haben.", use: "Das trägt ein Team durch zähe Phasen. Mach es auch im Weekly sichtbar, nicht nur unter vier Augen." },
      askImpact: { text: "Du fragst nach, wie du rüberkommst.", use: "So erfährst du früh, was im Team ankommt, und andere trauen sich eher, dasselbe zu tun." },
      ownShare: { text: "Wenn etwas schiefgeht, schaust du zuerst auf deinen eigenen Anteil.", use: "Das macht Fehler im Team besprechbar, ohne Schuldfrage." },
    },
    wayUse: {
      verstehen: "Nutze das bei neuen Leuten im Team und in Kundengesprächen: Du merkst früh, wenn etwas nicht stimmt.",
      ansprechen: "Du kannst in Retros das Thema eröffnen, das sonst liegen bleibt.",
      struktur: "Gut, wenn ihr Entscheidungsregeln, Rollen oder einen festen Rhythmus braucht: Du bringst Ordnung in Fragen, die sonst im Kreis laufen.",
      abstand: "In hitzigen Momenten kannst du vorschlagen, kurz zu unterbrechen und mit klarem Kopf weiterzumachen.",
      behaupten: "Gut in Verhandlungen und wenn eine Entscheidung Rückgrat braucht.",
      ausgleichen: "Wenn die Stimmung kippt, hältst du die Zusammenarbeit am Laufen und baust Brücken.",
      laufen: "So bleibt Kraft für die Themen, die wirklich zählen.",
    },
    steady: { template: "**Ruhe reinbringen** {verb} {names}.", singular: "kann", plural: "können" },
    wayLine: "**{names}** {verb}, {so}.",
    unsShort: { caught: "überträgt sich das schnell auf dich.", calm: "bleibst du selbst eher gelassen." },
    wayOften: {
      verstehen: ["will oft erst verstehen", "wollen oft erst verstehen"],
      ansprechen: ["spricht oft offen an", "sprechen oft offen an"],
      struktur: ["schafft oft Struktur", "schaffen oft Struktur"],
      abstand: ["gewinnt oft erst Abstand", "gewinnen oft erst Abstand"],
      behaupten: ["behauptet oft den eigenen Standpunkt", "behaupten oft den eigenen Standpunkt"],
      ausgleichen: ["gleicht oft aus", "gleichen oft aus"],
      laufen: ["lässt Dinge oft laufen", "lassen Dinge oft laufen"],
    },
    waySo: {
      verstehen: "so klären sich Missverständnisse, bevor sie persönlich werden",
      ansprechen: "so staut sich wenig auf, und alle wissen, woran sie sind",
      struktur: "so wird aus einem Streit eine Frage, die sich lösen lässt",
      abstand: "so wird seltener etwas gesagt, das man später bereut",
      behaupten: "so bekommt die Sache Gewicht, und Wichtiges wird nicht leichtfertig aufgegeben",
      ausgleichen: "so bleibt das Team handlungsfähig, und die Beziehung wird geschont",
      laufen: "so werden Kleinigkeiten nicht größer gemacht, als sie sind",
    },
    leads: { WAHR: "Wenn bei jemandem etwas nicht stimmt,", REG: "Unter Druck", KON: "Im Konflikt", FB: "Bei Rückmeldungen", REF: "Wenn etwas schiefgeht," },
    phrases: {
      WAHR: {
        verstehen: ["fragt", "fragen", "nach, statt etwas anzunehmen"],
        ansprechen: ["spricht", "sprechen", "es direkt an"],
        struktur: ["holt", "holen", "es in eine Runde, in der man darüber reden kann"],
        abstand: ["lässt", "lassen", "der Person erst einmal Raum"],
        behaupten: ["hat", "haben", "sich schnell ein Bild gemacht"],
        ausgleichen: ["stellt", "stellen", "sich auf die Person ein"],
        laufen: ["nimmt", "nehmen", "das Gesagte eher beim Wort"],
        mixed: ["geht", "gehen", "je nach Lage verschieden vor"],
      },
      REG: {
        verstehen: ["schaut", "schauen", "erst, was eigentlich los ist"],
        ansprechen: ["spricht", "sprechen", "Ärger direkt an"],
        struktur: ["vertagt", "vertagen", "das Gespräch auf einen festen Zeitpunkt"],
        abstand: ["schläft", "schlafen", "erst eine Nacht darüber"],
        behaupten: ["hält", "halten", "sofort dagegen"],
        ausgleichen: ["lenkt", "lenken", "eher ein, damit die Lage ruhig bleibt"],
        laufen: ["behält", "behalten", "es eher für sich"],
        mixed: ["reagiert", "reagieren", "je nach Lage verschieden"],
      },
      KON: {
        verstehen: ["will", "wollen", "zuerst verstehen, worum es der anderen Seite geht"],
        ansprechen: ["spricht", "sprechen", "an, was zwischen euch steht"],
        struktur: ["sucht", "suchen", "nach klaren Kriterien oder Hilfe von außen"],
        abstand: ["vertagt", "vertagen", "lieber, wenn es hitzig wird"],
        behaupten: ["vertritt", "vertreten", "die eigene Position mit Nachdruck"],
        ausgleichen: ["kommt", "kommen", "eher entgegen"],
        laufen: ["lässt", "lassen", "die Sache lieber ruhen"],
        mixed: ["geht", "gehen", "je nach Thema verschieden vor"],
      },
      FB: {
        verstehen: ["fragt", "fragen", "nach Beispielen, statt sich zu verteidigen"],
        ansprechen: ["sagt", "sagen", "Kritisches direkt und konkret"],
        struktur: ["holt", "holen", "sich Rückmeldung lieber in einem festen Rahmen"],
        abstand: ["lässt", "lassen", "Kritik erst einmal sacken"],
        behaupten: ["erklärt", "erklären", "eher, warum es so gemacht wurde"],
        ausgleichen: ["kommt", "kommen", "schnell entgegen"],
        laufen: ["lässt", "lassen", "Kritik eher an sich vorbeiziehen"],
        mixed: ["geht", "gehen", "je nach Lage verschieden damit um"],
      },
      REF: {
        selbst: ["schaut", "schauen", "zuerst auf den eigenen Anteil"],
        aussen: ["schaut", "schauen", "eher auf die Umstände oder gleich nach vorn"],
        ausgleichen: ["nimmt", "nehmen", "schnell alles auf sich"],
        mixed: ["schaut", "schauen", "mal auf sich, mal auf die Umstände"],
      },
    },
    all: { 2: "beide", 3: "alle drei", 4: "alle vier" },
    and: "und",
  },
  en: {
    title: "Working with others",
    subtitle: "Emotional skills",
    beta: "Beta",
    ichLead: "What you bring to working with others and how you handle pressure, conflict and the mood in the team, from your answers to short scenarios and to questions about the last few months.",
    teamLead: "What you bring to working together and how you handle pressure, conflict and the mood in the team.",
    base: "Based on what {names} shared.",
    you: "you",
    strengthsIch: "What you bring",
    strengthsTeam: "What you bring as a team",
    hard: "When things get difficult",
    arc: "Your arc in difficult situations",
    fullIch: "See the full report →",
    fullTeam: "Your full team view →",
    talk: "What you can talk about",
    more: "More in chapter {n}.",
    open: "You haven't done this part yet. It is optional and takes about 20 to 25 minutes.",
    openCta: "Answer the questions →",
    started: "You have started; your answers are saved.",
    startedCta: "Continue →",
    waiting: "This shows how you work together once at least two of you have shared their answers.",
    waitingCta: "Choose what you share here →",
    strengths: {
      steady: { text: "You bring calm into uncertain phases without sugar-coating.", use: "When funding wobbles or a customer drops out, that can be exactly your role in the team." },
      rebound: { text: "After setbacks you find your way back into action.", use: "After a rejection you can help the others see the next step." },
      praise: { text: "You tell others concretely what they did well.", use: "That carries a team through tough phases. Make it visible in the weekly too, not only one-to-one." },
      askImpact: { text: "You ask how you come across.", use: "That way you learn early what lands in the team, and others are more likely to do the same." },
      ownShare: { text: "When something goes wrong, you look at your own part first.", use: "That makes mistakes discussable in the team without blame." },
    },
    wayUse: {
      verstehen: "Use it with new people in the team and in customer conversations: you notice early when something is off.",
      ansprechen: "In retros you can open the topic that would otherwise stay on the table.",
      struktur: "Useful when you need decision rules, roles or a fixed rhythm: you bring order to questions that would otherwise go round in circles.",
      abstand: "In heated moments you can suggest a short break so everyone continues with a clear head.",
      behaupten: "Useful in negotiations and when a decision needs backbone.",
      ausgleichen: "When the mood tips, you keep the collaboration going and build bridges.",
      laufen: "That leaves energy for the topics that really matter.",
    },
    steady: { template: "**{names}** {verb} calm into a restless team.", singular: "can bring", plural: "can bring" },
    wayLine: "**{names}** {verb}, {so}.",
    unsShort: { caught: "it quickly rubs off on you.", calm: "you stay fairly calm yourself." },
    wayOften: {
      verstehen: ["often wants to understand first", "often want to understand first"],
      ansprechen: ["often speaks openly", "often speak openly"],
      struktur: ["often creates structure", "often create structure"],
      abstand: ["often steps back first", "often step back first"],
      behaupten: ["often holds their ground", "often hold their ground"],
      ausgleichen: ["often balances things out", "often balance things out"],
      laufen: ["often lets things run", "often let things run"],
    },
    waySo: {
      verstehen: "so misunderstandings clear up before they get personal",
      ansprechen: "so little builds up and everyone knows where they stand",
      struktur: "so a dispute turns into a question that can be solved",
      abstand: "so less gets said that people later regret",
      behaupten: "so the matter carries weight and important things are not given up lightly",
      ausgleichen: "so the team stays able to act and the relationship is protected",
      laufen: "so small things don't get bigger than they are",
    },
    leads: { WAHR: "When something is off with someone,", REG: "Under pressure,", KON: "In a conflict,", FB: "With feedback,", REF: "When something goes wrong," },
    phrases: {
      WAHR: {
        verstehen: ["asks", "ask", "rather than assuming"],
        ansprechen: ["raises", "raise", "it directly"],
        struktur: ["brings", "bring", "it into a meeting where it can be talked about"],
        abstand: ["gives", "give", "the person some room first"],
        behaupten: ["forms", "form", "a picture quickly"],
        ausgleichen: ["adjusts", "adjust", "to the person"],
        laufen: ["takes", "take", "what is said at face value"],
        mixed: ["handles", "handle", "it differently depending on the situation"],
      },
      REG: {
        verstehen: ["first looks", "first look", "at what is really going on"],
        ansprechen: ["raises", "raise", "anger directly"],
        struktur: ["postpones", "postpone", "the conversation to a fixed time"],
        abstand: ["sleeps", "sleep", "on it first"],
        behaupten: ["pushes", "push", "back straight away"],
        ausgleichen: ["gives", "give", "way so things stay calm"],
        laufen: ["keeps", "keep", "it to themselves"],
        mixed: ["reacts", "react", "differently depending on the situation"],
      },
      KON: {
        verstehen: ["first wants", "first want", "to understand what the other side is after"],
        ansprechen: ["names", "name", "what stands between you"],
        struktur: ["looks", "look", "for clear criteria or outside help"],
        abstand: ["prefers", "prefer", "to postpone when it heats up"],
        behaupten: ["argues", "argue", "their position with emphasis"],
        ausgleichen: ["tends", "tend", "to meet the other side halfway"],
        laufen: ["prefers", "prefer", "to let the matter rest"],
        mixed: ["handles", "handle", "it differently depending on the topic"],
      },
      FB: {
        verstehen: ["asks", "ask", "for examples rather than defending themselves"],
        ansprechen: ["says", "say", "critical things directly and concretely"],
        struktur: ["prefers", "prefer", "to get feedback in a set format"],
        abstand: ["lets", "let", "criticism sink in first"],
        behaupten: ["tends", "tend", "to explain why it was done that way"],
        ausgleichen: ["quickly meets", "quickly meet", "the other side halfway"],
        laufen: ["tends", "tend", "to let criticism pass by"],
        mixed: ["deals", "deal", "with it differently depending on the situation"],
      },
      REF: {
        selbst: ["looks", "look", "at their own part first"],
        aussen: ["tends", "tend", "to look at the circumstances or straight ahead"],
        ausgleichen: ["quickly takes", "quickly take", "everything on themselves"],
        mixed: ["looks", "look", "sometimes at themselves, sometimes at the circumstances"],
      },
    },
    all: { 2: "both", 3: "all three", 4: "all four" },
    and: "and",
  },
};
