import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { nextOpenSteps, type ProgramTodo } from "@/features/advisor/programTodoModel";
import { nextFlowSteps, type ProgramFlow } from "@/features/advisor/programFlowModel";
import { programViewTitles } from "@/features/advisor/ProgramFlowSection";

/**
 * Die Kurzfassung von "Für euer Programm noch zu tun" auf der Startseite: die nächsten (höchstens drei) offenen Schritte und der Weg zur
 * ganzen Liste. Steht nur da, solange etwas offen ist - ist alles erledigt, verschwindet der Kasten (Accelerator-Programm, 01.12.2026).
 */
export async function ProgramTodoDashboard({ todos, flows = [] }: { todos: ProgramTodo[]; flows?: ProgramFlow[] }) {
  // Programme mit Ablauf (02.12.2026): die naechsten Pflichtschritte in der Reihenfolge des Programms; die anderen wie bisher.
  const flowIds = new Set(flows.map((flow) => flow.programId));
  const flowNext = nextFlowSteps(flows, 3);
  const next = nextOpenSteps(todos.filter((todo) => !flowIds.has(todo.programId)), Math.max(0, 3 - flowNext.length));
  const pendingConsent = todos.filter((todo) => !todo.iApproved);
  if (flowNext.length === 0 && next.length === 0 && pendingConsent.length === 0) return null;
  const t = await getTranslations("advisor.programTodo");
  const tFlow = await getTranslations("advisor.programFlow");
  const titles = flowNext.length > 0 ? await programViewTitles() : null;
  const tStep = (key: string) => t(`steps.${key}.title`);
  const head = flowNext[0]?.flow ?? next[0]?.todo ?? pendingConsent[0];
  // Mehrere Programme: der Name der Organisation steht dann an jedem Schritt statt einmal oben.
  const several = new Set([...flowNext.map(({ flow }) => flow.programId), ...next.map(({ todo }) => todo.programId)]).size > 1;
  return (
    <section aria-labelledby="dash-program-todo" className="rounded-card border border-line bg-surface p-5 shadow-[0_10px_25px_rgba(15,23,42,0.035)] sm:p-6" data-program-todo-dashboard>
      {several ? null : <p className="text-xs font-semibold text-action-ink">{head?.orgName}</p>}
      <h2 id="dash-program-todo" className="mt-1 text-xl font-semibold text-ink">{flowNext.length > 0 ? tFlow("dashboard.title") : t("title")}</h2>
      {pendingConsent.length > 0 ? (
        <p className="mt-3 text-body text-ink-soft">
          <Link href="/programm" className="font-semibold text-action-ink underline-offset-4 hover:underline">{t("consent")}</Link>
        </p>
      ) : null}
      {flowNext.length > 0 && titles ? (
        <ol className="mt-3 divide-y divide-line" data-program-flow-dashboard>
          {flowNext.map(({ flow, step }, index) => (
            <li key={`${flow.programId}-${step.view}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="min-w-0 text-body font-semibold text-ink">
                {titles[step.view]}
                {index === 0 ? <span className="ml-2 rounded-full bg-action px-2 py-0.5 align-middle text-xs font-semibold text-white">{tFlow("founder.next")}</span> : null}
                {several ? <span className="block text-xs font-medium text-muted">{flow.orgName}</span> : null}
              </span>
              <Link href={step.href} className="inline-flex min-h-11 items-center rounded-control bg-action px-4 text-small font-semibold text-white hover:bg-action-strong">
                {step.kind === "person" ? tFlow("founder.ctaPerson") : tFlow("founder.ctaTeam")}
              </Link>
            </li>
          ))}
        </ol>
      ) : null}
      {next.length > 0 ? (
        <ul className="mt-3 divide-y divide-line">
          {next.map(({ todo, step }) => (
            <li key={`${todo.programId}-${step.key}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span className="min-w-0 text-body font-semibold text-ink">
                {tStep(step.key)}
                {several ? <span className="block text-xs font-medium text-muted">{todo.orgName}</span> : null}
              </span>
              <Link href={step.href} className="inline-flex min-h-11 items-center rounded-control bg-action px-4 text-small font-semibold text-white hover:bg-action-strong">
                {t(`steps.${step.key}.cta`)}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <Link href="/programm" className="mt-3 inline-flex min-h-11 items-center text-small font-semibold text-action-ink underline-offset-4 hover:underline">{t("dashboard.more")} →</Link>
    </section>
  );
}
