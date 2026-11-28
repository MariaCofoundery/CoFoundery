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
