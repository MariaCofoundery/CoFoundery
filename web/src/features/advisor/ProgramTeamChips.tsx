import { getTranslations } from "next-intl/server";
import { consentMissing, openFor, stepsOf, type PersonStep, type ProgramChecklist } from "@/features/advisor/programChecklistModel";

type Chip = { key: string; text: string; tone: "ok" | "open" | "wait" };

/**
 * Die Chips einer Teamzeile: Klartext statt Zahl, "erledigt" in Grün, "offen" grau, "fehlt noch" in Orange. Höchstens vier Stück, damit
 * die Liste ruhig bleibt; der Rest steht auf der Teamseite (Accelerator-Programm, 01.12.2026).
 */
export async function buildProgramTeamChips(checklist: ProgramChecklist, locale: string, optional: readonly string[] = []): Promise<{ chips: Chip[]; more: number }> {
  const t = await getTranslations("advisor.programTeams.chips");
  const tViews = await getTranslations("advisor.teamProgram.views");
  const chips: Chip[] = [];
  const date = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "medium", timeZone: "Europe/Berlin" }).format(new Date(iso));
  if (!checklist.active) {
    // Zu: nur der Grund in Worten. "Alle haben zugestimmt" stünde sonst neben "noch zu" (Durchsicht 01.12.2026).
    const missing = consentMissing(checklist);
    // Wer schon zugestimmt hat, steht mit Namen da (05.12.2026); wer noch nicht, bleibt ohne Namen.
    const agreed = checklist.members.filter((m) => m.consented && m.name).map((m) => m.name);
    if (checklist.reason === "waiting_consent" && agreed.length > 0) chips.push({ key: "agreed", text: t("consentDone", { names: agreed.join(", ") }), tone: "ok" });
    if (checklist.reason === "waiting_consent" && missing > 0) chips.push({ key: "consent", text: t("consentMissing", { count: missing }), tone: "wait" });
    return { chips, more: 0 };
  }
  chips.push({ key: "consent", text: t("consentAll"), tone: "ok" });
  // Optionale Schritte des Programmablaufs sind kein "fehlt noch" (03.12.2026); sie stehen auf der Teamseite.
  const open = stepsOf(checklist).filter((step) => !optional.includes(step) && openFor(checklist, step).length > 0);
  for (const step of open.slice(0, 2)) {
    const names = openFor(checklist, step).filter(Boolean);
    chips.push({ key: `step-${step}`, text: t("stepOpen", { step: tViews(`items.${step as PersonStep}.title`), names: names.length ? names.join(", ") : "…" }), tone: "wait" });
  }
  if (open.length === 0 && stepsOf(checklist).length > 0) chips.push({ key: "steps", text: optional.length > 0 ? t("stepsRequiredDone") : t("stepsAllDone"), tone: "ok" });
  const tm = checklist.team;
  const tools: Chip[] = [];
  if (tm.teamCompare !== undefined) tools.push({ key: "tc", text: tm.teamCompare ? t("teamCompareReady") : t("teamCompareWaiting"), tone: tm.teamCompare ? "ok" : "open" });
  if (tm.ventureCompare !== undefined) tools.push({ key: "vc", text: tm.ventureCompare ? t("ventureCompareReady") : t("ventureCompareWaiting"), tone: tm.ventureCompare ? "ok" : "open" });
  if (tm.setup !== undefined) tools.push({ key: "su", text: tm.setup ? t("setupStarted") : t("setupNot"), tone: tm.setup ? "ok" : "open" });
  if (tm.financing !== undefined) tools.push({ key: "fi", text: tm.financing ? t("financingDone") : t("financingNot"), tone: tm.financing ? "ok" : "open" });
  if (tm.testproject !== undefined) tools.push({ key: "tp", text: tm.testproject ? t("testprojectYes") : t("testprojectNot"), tone: tm.testproject ? "ok" : "open" });
  if (tm.checkinLast !== undefined) tools.push({ key: "ci", text: tm.checkinLast ? t("checkinLast", { date: date(tm.checkinLast) }) : t("checkinNot"), tone: tm.checkinLast ? "ok" : "open" });
  const room = Math.max(0, 4 - chips.length);
  const shown = tools.slice(0, room);
  return { chips: [...chips, ...shown], more: tools.length - shown.length };
}

const TONE = { ok: "bg-[#e3f3ef] text-[#0b5f57]", open: "bg-[#f1f0f7] text-[#4a4d68]", wait: "bg-[#fdf0e1] text-[#8a4300]" } as const;
const MARK = { ok: "✓ ", open: "", wait: "" } as const;

export async function ProgramTeamChips({ checklist, locale, optional = [] }: { checklist: ProgramChecklist; locale: string; optional?: readonly string[] }) {
  const { chips, more } = await buildProgramTeamChips(checklist, locale, optional);
  const t = await getTranslations("advisor.programTeams.chips");
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Status">
      {chips.map((chip) => (
        <li key={chip.key} className={`inline-flex items-center rounded-full px-3 py-1.5 text-[13px] font-medium leading-tight ${TONE[chip.tone]}`}>
          {MARK[chip.tone]}
          {chip.text}
        </li>
      ))}
      {more > 0 ? <li className="inline-flex items-center rounded-full bg-white px-3 py-1.5 text-[13px] text-slate-500 ring-1 ring-slate-200">{t("more", { count: more })}</li> : null}
    </ul>
  );
}
