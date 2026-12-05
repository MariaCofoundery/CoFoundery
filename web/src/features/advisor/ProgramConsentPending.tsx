import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { MyTeamProgram } from "@/features/advisor/teamProgramData";

/**
 * Programm-Zustimmung, die noch fehlt (05.12.2026, Probelauf HIT Campus): Wer ueber eine normale Team-Einladung in ein Team kommt, das
 * schon in einem Programm ist, hat dem Programm nie zugestimmt - und das ganze Team wartet, ohne dass jemand es merkt. Dieser Hinweis
 * steht auf dem Start und auf der Teamseite, bis die Person entschieden hat. Er fuehrt nur zur Seite „Mein Programm“, wo die genaue
 * Liste steht; zugestimmt wird nie still und nie hier.
 */
export async function ProgramConsentPending({ programs, teamId }: { programs: MyTeamProgram[]; teamId?: string }) {
  const pending = programs.filter((program) => !program.iApproved && (!teamId || program.teamId === teamId));
  if (pending.length === 0) return null;
  const t = await getTranslations("advisor.teamProgram.consentPending");
  return (
    <section aria-label={t("title")} className="grid gap-3" data-program-consent-pending>
      {pending.map((program) => (
        <div key={program.programId} className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4 sm:p-5">
          <p className="text-sm font-semibold text-[#0b1f3a]">{t("title")}</p>
          <p className="mt-1 text-sm leading-6 text-slate-700">{t("text", { org: program.orgName })}</p>
          <Link href={`/programm#programm-${program.programId}`} className="brand-cta mt-3 inline-flex min-h-10 w-fit items-center rounded-xl px-4 text-sm font-semibold">
            {t("button")}
          </Link>
        </div>
      ))}
    </section>
  );
}
