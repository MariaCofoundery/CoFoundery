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
