import { getLocale, getTranslations } from "next-intl/server";
import {
  decideProgramExtensionAction,
  proposeProgramExtensionAction,
  withdrawProgramExtensionAction,
} from "@/features/advisor/teamProgramActions";
import type { MyProgramExtension, OrgProgramExtension } from "@/features/advisor/programExtensionData";
import { SubmitButton } from "@/features/ui/SubmitButton";

/**
 * Programm verlängern. Zwei Seiten, eine Regel: Das Ende eines Programms ändert sich nur, wenn JEDE aktuelle Teamperson zustimmt.
 *
 * Teamseite: Wer vorschlägt, welches Ende, und wie viele noch fehlen (nie, wer). "Nicht verlängern" beendet den Vorschlag, das Ende
 * bleibt. Organisation: ein Datum vorschlagen, den Stand sehen, zurückziehen. Kein Vorschlag gilt von selbst.
 */
function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Europe/Berlin" }).format(new Date(value));
}

export async function ProgramExtensionForTeam({ extensions }: { extensions: MyProgramExtension[] }) {
  if (extensions.length === 0) return null;
  const [t, locale] = await Promise.all([getTranslations("advisor.programExtension"), getLocale()]);
  return (
    <section aria-labelledby="program-extension-title" className="mt-5 rounded-card border border-[#cfe8f0] bg-[#f1fafc] p-5 sm:p-6">
      <h2 id="program-extension-title" className="text-xl font-semibold text-ink">{t("teamTitle")}</h2>
      <ul className="mt-3 space-y-4">
        {extensions.map((extension) => (
          <li key={extension.extensionId} className="rounded-card bg-surface p-4">
            <p className="text-body leading-7 text-ink-soft">
              {t("teamText", {
                org: extension.orgName ?? t("theOrganization"),
                from: formatDate(extension.previousEnd, locale),
                to: formatDate(extension.proposedEnd, locale),
              })}
            </p>
            {extension.note ? <p className="mt-1 text-small text-muted">„{extension.note}“</p> : null}
            <p className="mt-2 text-xs leading-6 text-muted">{t("teamRule")}</p>
            {extension.myDecision === "approved" ? (
              <p className="mt-3 text-small font-semibold text-emerald-800">
                {t("iApproved")} {extension.pendingCount > 0 ? t("stillMissing", { count: extension.pendingCount }) : ""}
              </p>
            ) : (
              <form action={decideProgramExtensionAction} className="mt-3 flex flex-wrap items-center gap-3">
                <input type="hidden" name="extensionId" value={extension.extensionId} />
                <SubmitButton
                  label={t("approve")}
                  pendingLabel="…"
                  intent="approve"
                  className="inline-flex min-h-11 items-center rounded-control bg-action px-5 text-small font-semibold text-white"
                />
                <SubmitButton
                  label={t("decline")}
                  pendingLabel="…"
                  intent="decline"
                  className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-5 text-small font-medium text-ink-soft"
                />
              </form>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export async function ProgramExtensionForOrg({
  programId,
  currentEnd,
  extension,
  status,
}: {
  programId: string;
  currentEnd: string | null;
  extension: OrgProgramExtension | null;
  status?: string;
}) {
  const [t, locale] = await Promise.all([getTranslations("advisor.programExtension"), getLocale()]);
  const open = extension?.status === "open" ? extension : null;
  const suggested = new Date(currentEnd ? new Date(currentEnd).getTime() : Date.now());
  suggested.setMonth(suggested.getMonth() + 6);
  return (
    <section aria-labelledby="org-extension-title" className="rounded-card border border-line bg-surface p-5">
      <h3 id="org-extension-title" className="text-base font-semibold text-ink">{t("orgTitle")}</h3>
      <p className="mt-1 text-body text-muted">
        {currentEnd ? t("orgCurrent", { date: formatDate(currentEnd, locale) }) : null} {t("orgRule")}
      </p>
      {status && t.has(`orgStatus.${status}`) ? <p role="status" className="mt-2 rounded-control bg-page px-3 py-2 text-small text-ink-soft">{t(`orgStatus.${status}`)}</p> : null}
      {open ? (
        <div className="mt-3">
          <p className="text-small font-medium text-ink-soft">
            {t("orgOpen", { date: formatDate(open.proposedEnd, locale), count: open.pendingCount })}
          </p>
          <form action={withdrawProgramExtensionAction} className="mt-2">
            <input type="hidden" name="programId" value={programId} />
            <input type="hidden" name="extensionId" value={open.extensionId} />
            <SubmitButton label={t("withdraw")} pendingLabel="…" className="inline-flex min-h-11 items-center rounded-control border border-line px-4 text-small font-medium text-ink-soft" />
          </form>
        </div>
      ) : (
        <form action={proposeProgramExtensionAction} className="mt-3 grid gap-3 sm:max-w-md">
          {extension && extension.status !== "withdrawn" ? (
            <p className="text-small text-muted">{t(extension.status === "approved" ? "orgLastApproved" : "orgLastDeclined", { date: formatDate(extension.proposedEnd, locale) })}</p>
          ) : null}
          <input type="hidden" name="programId" value={programId} />
          <label className="grid gap-1 text-small font-medium text-ink-soft">
            {t("newEnd")}
            <input type="date" name="newEnd" required defaultValue={suggested.toISOString().slice(0, 10)} className="min-h-11 rounded-control border border-line px-3 text-small" />
          </label>
          <label className="grid gap-1 text-small font-medium text-ink-soft">
            {t("note")}
            <input type="text" name="note" maxLength={400} className="min-h-11 rounded-control border border-line px-3 text-small" />
          </label>
          <SubmitButton label={t("propose")} pendingLabel="…" className="inline-flex min-h-11 items-center justify-self-start rounded-control bg-action px-5 text-small font-semibold text-white" />
        </form>
      )}
    </section>
  );
}
