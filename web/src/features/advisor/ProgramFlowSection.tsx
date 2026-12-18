import { getTranslations } from "next-intl/server";
import { ProgramFlowEditor, type ProgramFlowLabels } from "@/features/advisor/ProgramFlowEditor";
import { createProgramFlowAction, deleteProgramFlowAction } from "@/features/advisor/programFlowActions";
import type { ProgramFlowSummaryRow } from "@/features/advisor/programFlowData";
import type { FlowStepSetting } from "@/features/advisor/programFlowModel";
import { ProgramFlowPreviewSelect, type FlowPreview } from "@/features/advisor/ProgramFlowPreviewSelect";
import { BETA_VIEWS, PROGRAM_VIEWS, type ProgramView } from "@/features/advisor/programViews";
import { SubmitButton } from "@/features/ui/SubmitButton";

/** Titel aller Bereiche (dieselben wie in der Ankreuzliste und in der Zustimmung). */
export async function programViewTitles(): Promise<Record<ProgramView, string>> {
  const t = await getTranslations("advisor.teamProgram.views");
  return Object.fromEntries(PROGRAM_VIEWS.map((view) => [view, t(`items.${view}.title`)])) as Record<ProgramView, string>;
}

const ERRORS = ["empty", "needsWork", "forbidden", "emotionalOptional", "nameTaken", "name", "inUse", "assign"];

/**
 * Programmablaeufe einstellen (02.12.2026), unter Einstellungen (Reiter "Programmablauf"). Seit dem Abend desselben Tages benannt: mehrere Ablaeufe
 * je Organisation (z. B. je Batch), einer ist der Standard. Die Zustimmungsregel steht im Klartext daneben.
 */
export async function ProgramFlowSection({ orgId, flows, selected, flow, status, error }: {
  orgId: string;
  flows: ProgramFlowSummaryRow[];
  selected: ProgramFlowSummaryRow | null;
  flow: FlowStepSetting[];
  status: "saved" | "created" | "deleted" | "assigned" | null;
  error: string | null;
}) {
  const t = await getTranslations("advisor.programFlow");
  const titles = await programViewTitles();
  const keys = ["requiredTitle", "optionalTitle", "offTitle", "none", "required", "optional", "up", "down", "remove", "add", "due", "dueHint", "person", "team", "needsWork", "save", "beta", "onlyOptional"] as const;
  const labels = Object.fromEntries(keys.map((key) => [key, t(key)])) as ProgramFlowLabels;
  const base = `/advisor/organisation?org=${encodeURIComponent(orgId)}&tab=flow`;
  return (
    <section id="programmablauf" aria-labelledby="program-flow-title" className="scroll-mt-24 rounded-card border border-line bg-[#f7f6fc] p-5 sm:p-6" data-program-flow>
      <h2 id="program-flow-title" className="text-heading font-semibold text-ink">{t("title")}</h2>
      <p className="mt-1 max-w-3xl text-body text-muted">{t("intro")} {t("perBatch")}</p>
      <p className="mt-2 max-w-3xl rounded-control bg-surface px-3 py-2 text-xs leading-5 text-muted" data-program-flow-consent>{t("consentNote")}</p>
      {status ? <p role="status" className="mt-3 rounded-control border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-small text-emerald-900">{t(status)}</p> : null}
      {error ? <p role="alert" className="mt-3 rounded-control border border-rose-200 bg-rose-50 px-4 py-2.5 text-small text-rose-800">{t(`errors.${ERRORS.includes(error) ? error : "invalid"}`)}</p> : null}

      {flows.length > 0 ? (
        <div className="mt-4" data-program-flows>
          <p className="text-small font-semibold text-ink">{t("flowsTitle")}</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {flows.map((f) => (
              <li key={f.flowId}>
                <a href={`${base}&flow=${f.flowId}#programmablauf`} aria-current={selected?.flowId === f.flowId ? "page" : undefined}
                  className={`inline-flex min-h-11 flex-col justify-center rounded-card border px-4 py-1.5 text-left ${selected?.flowId === f.flowId ? "border-violet-600 bg-surface ring-2 ring-violet-200" : "border-line bg-surface hover:border-violet-300"}`}>
                  <span className="text-small font-semibold text-ink">{f.name}{f.isDefault && f.name.trim().toLowerCase() !== t("standard").toLowerCase() ? <span className="ml-2 rounded-full bg-violet-100 px-2 py-[1px] text-micro font-semibold text-violet-900">{t("standard")}</span> : null}</span>
                  <span className="text-xs text-muted">{t("stepsTeams", { steps: f.steps, teams: f.teams })}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-4 rounded-card border border-line bg-white/60 p-4">
        {selected ? <p className="mb-3 text-xs font-semibold text-action-ink">{t("editing", { name: selected.name })}</p> : null}
        <ProgramFlowEditor orgId={orgId} initial={flow} titles={titles} labels={labels} flowId={selected?.flowId ?? null} flowName={selected?.name ?? null} nameLabel={t("nameLabel")} />
        {selected && !selected.isDefault ? (
          <form action={deleteProgramFlowAction} className="mt-3 flex flex-wrap items-center gap-3">
            <input type="hidden" name="orgId" value={orgId} />
            <input type="hidden" name="flowId" value={selected.flowId} />
            <SubmitButton label={t("delete")} pendingLabel="…" className="inline-flex min-h-10 items-center rounded-control px-3 text-small font-medium text-rose-700 underline-offset-4 hover:underline" />
            <span className="text-xs text-muted">{t("deleteHint")}</span>
          </form>
        ) : null}
      </div>

      {flows.length > 0 ? (
        <form action={createProgramFlowAction} className="mt-4 flex flex-wrap items-end gap-3" data-program-flow-new>
          <input type="hidden" name="orgId" value={orgId} />
          <label className="min-w-0">
            <span className="block text-small font-semibold text-ink">{t("newTitle")}</span>
            <input name="name" required maxLength={80} placeholder={t("newName")} className="mt-1 min-h-11 w-64 max-w-full rounded-control border border-line bg-surface px-3 text-small" />
          </label>
          <label>
            <span className="block text-xs text-muted">{t("copyFrom")}</span>
            <select name="copyFrom" defaultValue={selected?.flowId ?? ""} className="mt-1 min-h-11 rounded-control border border-line bg-surface px-3 text-small">
              {flows.map((f) => <option key={f.flowId} value={f.flowId}>{f.name}</option>)}
            </select>
          </label>
          <SubmitButton label={t("create")} pendingLabel="…" className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-4 text-small font-semibold text-ink-soft hover:bg-page" />
        </form>
      ) : null}
    </section>
  );
}

/** Auswahl des Ablaufs beim Erzeugen eines Codes oder Teamlinks (statt der Ankreuzliste, sobald es Ablaeufe gibt), mit Vorschau der Schritte. */
export async function ProgramFlowChooser({ flows, steps, idPrefix, locale, editHref }: { flows: ProgramFlowSummaryRow[]; steps: Record<string, FlowStepSetting[]>; idPrefix: string; locale: string; editHref: string }) {
  const t = await getTranslations("advisor.programFlow");
  const titles = await programViewTitles();
  const standard = flows.find((f) => f.isDefault) ?? flows[0];
  const date = (iso: string) => new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "medium", timeZone: "Europe/Berlin" }).format(new Date(`${iso}T12:00:00Z`));
  const previews: FlowPreview[] = flows.map((f) => ({
    flowId: f.flowId,
    label: `${f.name}${f.isDefault && f.name.trim().toLowerCase() !== t("standard").toLowerCase() ? ` (${t("standard")})` : ""} · ${t("stepsTeams", { steps: f.steps, teams: f.teams })}`,
    steps: (steps[f.flowId] ?? []).map((s) => ({ view: s.view, title: titles[s.view], required: s.required, due: s.dueOn ? t("previewDue", { date: date(s.dueOn) }) : null, beta: BETA_VIEWS.includes(s.view) })),
  }));
  return (
    <ProgramFlowPreviewSelect
      flows={previews}
      initialId={standard?.flowId ?? ""}
      idPrefix={idPrefix}
      editHref={editHref}
      labels={{ choose: t("choose"), hint: t("chooseHint"), edit: t("edit"), title: t("previewTitle"), required: t("previewRequired"), optional: t("previewOptional"), none: t("previewNone"), beta: t("beta") }}
    />
  );
}
