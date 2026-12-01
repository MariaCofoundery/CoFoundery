import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ProgramTodo } from "@/features/advisor/programTodoModel";

/**
 * "Für euer Programm noch zu tun": die Schritte, die das Programm gewählt hat, mit Häkchen und einem Weg zum offenen Schritt. Nach der
 * Zustimmung; solange etwas fehlt. Kein Prozent, kein "4 von 7" (Accelerator-Programm, 01.12.2026). Ein offener Schritt ist ein Hinweis,
 * kein Vorwurf: Er steht in Ruhe da, und das Programm sieht nur, was ohnehin freigegeben ist.
 */
export async function ProgramTodoCard({ todo }: { todo: ProgramTodo }) {
  const t = await getTranslations("advisor.programTodo");
  const open = todo.steps.filter((step) => !step.done);
  return (
    <section aria-labelledby={`todo-${todo.programId}`} className="rounded-2xl border border-[#e4e2f0] bg-white p-4 sm:p-5" data-program-todo>
      <h3 id={`todo-${todo.programId}`} className="text-lg font-semibold text-[#0b1f3a]">{t("title")}</h3>
      <p className="mt-1 text-sm leading-6 text-slate-600">{open.length > 0 ? t("intro") : t("allDone")}</p>
      <ul className="mt-3 divide-y divide-slate-100">
        <li className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-3 py-3">
          <span aria-hidden="true" className="grid h-6 w-6 place-items-center rounded-full bg-[#e3f3ef] text-[13px] font-bold text-[#0b5f57]">✓</span>
          <span className="text-[15px] font-semibold text-[#0b1f3a]">{t("consent")}</span>
          <span className="text-sm font-medium text-[#0b5f57]">{t("done")}</span>
        </li>
        {todo.steps.map((step) => (
          <li key={step.key} className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[1.75rem_minmax(0,1fr)_auto]">
            {step.done ? (
              <span aria-hidden="true" className="grid h-6 w-6 place-items-center rounded-full bg-[#e3f3ef] text-[13px] font-bold text-[#0b5f57]">✓</span>
            ) : (
              <span aria-hidden="true" className="ml-0.5 h-5 w-5 rounded-full border-2 border-[#b9b4d6]" />
            )}
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold text-[#0b1f3a]">{t(`steps.${step.key}.title`)}</span>
              {!step.done ? <span className="block text-sm leading-5 text-slate-600">{t(`steps.${step.key}.hint`)}</span> : null}
            </span>
            {step.done ? (
              <span className="text-sm font-medium text-[#0b5f57]">{t("done")}</span>
            ) : (
              <Link href={step.href} className="col-start-2 inline-flex min-h-11 w-fit items-center rounded-xl sm:col-start-auto bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] px-4 text-sm font-semibold text-white hover:opacity-90">
                {t(`steps.${step.key}.cta`)}
              </Link>
            )}
          </li>
        ))}
      </ul>
      {todo.team.length > 0 ? (
        <>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.12em] text-violet-700">{t("forTeam")}</p>
          <ul className="mt-1 divide-y divide-slate-100">
            {todo.team.map((item) => (
              <li key={item.key} className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-3 py-3">
                {item.done ? (
                  <span aria-hidden="true" className="grid h-6 w-6 place-items-center rounded-full bg-[#e3f3ef] text-[13px] font-bold text-[#0b5f57]">✓</span>
                ) : (
                  <span aria-hidden="true" className="ml-0.5 h-5 w-5 rounded-full border-2 border-[#b9b4d6]" />
                )}
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold text-[#0b1f3a]">{t(`team.${item.key}.title`)}</span>
                  <span className="block text-sm leading-5 text-slate-600">{item.done ? t(`team.${item.key}.done`) : t(`team.${item.key}.open`)}</span>
                </span>
                {item.done || item.key === "setup" ? (
                  <Link href={item.href} className="text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">{t("see")}</Link>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
