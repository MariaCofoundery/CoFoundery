import Link from "next/link";
import { berlinToday } from "@/lib/berlinTime";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { getDashboardRoleViews } from "@/features/dashboard/dashboardRoleData";
import { getMyAdvisorOrgs } from "@/features/advisor/orgData";
import { getOrgTeamPrograms, listEventFormats } from "@/features/advisor/teamProgramData";
import { saveEventFormatAction } from "@/features/advisor/teamProgramActions";
import { PlanEventList } from "@/features/advisor/PlanEventList";
import { loadSetup } from "@/features/advisor/setup/setupData";
import { isSetupStep, stepHref, type SetupStep } from "@/features/advisor/setup/setupModel";
import { setSetupHiddenAction, skipSetupStepAction } from "@/features/advisor/setup/setupActions";
import { OrgPeopleCards } from "@/features/advisor/OrgPeopleCards";
import { listOrgMemberCards } from "@/features/advisor/orgPeopleData";
import { getOrgMembers } from "@/features/advisor/orgData";
import { NavSettings } from "@/features/navigation/workspace/NavSettings";
import { loadNavPrefsForOrg } from "@/features/navigation/workspace/navPrefsData";
import { SetupSessionEnd, SetupSessionWriter } from "@/features/advisor/setup/SetupSessionClient";
import { SubmitButton } from "@/features/ui/SubmitButton";
import { AreaPayoff } from "@/features/onboarding/AreaPayoff";
import { ReminderAskSlot } from "@/features/onboarding/ReminderAskSlot";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const SUGGESTED_FORMATS = ["Workshop", "Masterclass", "Mentoring", "Office Hours", "Pitch-Training", "Fireside Chat", "Networking", "Demo Day"];

/**
 * "Los geht's" (Entwurf vom 05.11.2026): Einrichten Schritt fuer Schritt. Links die Liste mit dem Stand, rechts der
 * gewaehlte Schritt - was er bringt, wo man ihn spaeter findet, "jetzt machen" oder ueberspringen. Der Schritt
 * "Programm planen" geht gleich hier: Formate antippen, Termine tippen oder diktieren.
 */
export default async function SetupPage({ searchParams }: { searchParams?: Promise<{ org?: string; schritt?: string; cardSaved?: string; cardError?: string; fehler?: string }> }) {
  const query = (await searchParams) ?? {};
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/advisor/los-gehts"));
  const client = await createClient();
  const [t, roleViews, orgs] = await Promise.all([getTranslations("advisor.setup"), getDashboardRoleViews(user.id), getMyAdvisorOrgs(client)]);
  if (!roleViews.hasAdvisor) redirect("/dashboard");
  const org = orgs.find((entry) => entry.id === query.org) ?? orgs.find((entry) => entry.role === "owner") ?? orgs[0] ?? null;
  // Ohne Organisation ist der erste Schritt, das eigene Programm anzulegen.
  if (!org) redirect("/advisor/organisation");

  const setup = await loadSetup(client, org, user.id);
  const { items, done, total, next } = setup.progress;
  const current: SetupStep = isSetupStep(query.schritt) && items.some((item) => item.key === query.schritt) ? query.schritt : next ?? items[items.length - 1].key;
  const index = items.findIndex((item) => item.key === current);
  const currentState = items[index]?.state ?? "open";
  const [people, peopleCards, peoplePrograms] = current === "people" ? await Promise.all([getOrgMembers(client, org.id), listOrgMemberCards(client, org.id), getOrgTeamPrograms(client, org.id)]) : [[], new Map(), []];
  const tTeams = await getTranslations("advisor.teamProgram");
  // Schnellzugriff je Organisation (20270623120000): hier der dieser Organisation.
  const sidebarPrefs = current === "sidebar" ? await loadNavPrefsForOrg(client, org.id) : null;
  const formats = current === "plan" ? await listEventFormats(client, org.id) : [];
  const href = (step: SetupStep) => `/advisor/los-gehts?${new URLSearchParams({ org: org.id, schritt: step }).toString()}`;

  return (
    <main className="work-ui mx-auto grid w-full max-w-6xl gap-6 px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start lg:px-8">
      <div className="order-0 lg:col-span-2">
        <ReminderAskSlot />
        {/* Der erste Erfolg: sehen, wie es aussieht - mit der vorhandenen Beispielansicht (erfundenes Programm), solange noch nichts erledigt ist. */}
        {done === 0 ? <AreaPayoff title={t("exampleTitle")} text={t("exampleText")} cta={t("exampleCta")} href="/advisor/beispiel" /> : null}
      </div>
      <aside className="order-2 rounded-card border border-line bg-surface p-5 lg:order-1">
        <p className="text-small text-muted">{org.name}</p>
        <h1 className="font-sans mt-1 text-[30px] font-semibold leading-tight text-ink">{t("title")}</h1>
        <p className="mt-1 text-body text-ink-soft">{t("progress", { done, total })}</p>
        {query.fehler === "1" ? <p role="alert" className="mt-3 rounded-control border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-small text-rose-900">{t("error")}</p> : null}
        <div aria-hidden="true" className="mt-3 grid gap-1" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
          {items.map((item) => (
            <span key={item.key} className={`h-1.5 rounded-full ${item.state === "done" ? "bg-violet-600" : item.key === current ? "bg-violet-300" : "bg-slate-200"}`} />
          ))}
        </div>
        <ol className="mt-4 grid gap-1">
          {items.map((item, position) => (
            <li key={item.key}>
              <Link
                href={href(item.key)}
                aria-current={item.key === current ? "step" : undefined}
                className={`flex min-h-14 items-center gap-3 rounded-control px-2.5 py-2 ${item.key === current ? "bg-violet-50" : "hover:bg-page"}`}
              >
                <span
                  aria-hidden="true"
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-small font-bold ${
                    item.state === "done" ? "bg-emerald-700 text-white" : item.key === current ? "bg-action text-white" : "border-[1.5px] border-line bg-surface text-muted"
                  }`}
                >
                  {item.state === "done" ? "✓" : position + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-body ${item.key === current ? "font-bold text-ink" : item.state === "done" ? "font-medium text-muted" : "font-medium text-ink"}`}>{t(`steps.${item.key}.title`)}</span>
                  <span className="block text-small text-muted">
                    {item.state === "skipped" ? t("skippedShort") : t(`steps.${item.key}.short`)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
        <form action={setSetupHiddenAction} className="mt-3">
          <input type="hidden" name="orgId" value={org.id} />
          <input type="hidden" name="hidden" value="yes" />
          <SubmitButton label={t("later")} pendingLabel="…" className="inline-flex min-h-10 items-center text-left text-small text-muted underline-offset-4 hover:underline" />
        </form>
      </aside>

      <section aria-labelledby="step-title" className="order-1 grid gap-5 rounded-card border border-line bg-surface p-6 sm:p-8 lg:order-2">
        <p className="text-small font-semibold text-action-ink">{t("stepOf", { step: index + 1, total })}</p>
        <h2 id="step-title" className="font-sans -mt-3 text-[30px] font-semibold leading-tight text-ink">{t(`steps.${current}.title`)}</h2>
        <p className="max-w-2xl text-body leading-7 text-ink-soft">{t(`steps.${current}.text`)}</p>

        {current === "sidebar" ? (
          <NavSettings hasOrg orgId={org.id} orgName={org.name} prefs={sidebarPrefs} back="setup" />
        ) : null}

        {current === "people" ? (
          <OrgPeopleCards orgId={org.id} members={people} cards={peopleCards} isOwner={org.isLead && org.rights.people} canSelf={org.rights.people} programs={peoplePrograms.filter((program) => program.isActive).map((program) => ({ programId: program.programId, name: program.teamName ?? tTeams("unnamedTeam") }))} back="setup" savedUserId={query.cardSaved ?? null} error={query.cardError ?? null} />
        ) : null}

        {/* Auch erledigt bleibt der Programmplan hier offen: zurueckklicken heisst nachtragen oder korrigieren (16.12.2026). */}
        {current === "plan" ? (
          <div className="grid gap-4 xl:grid-cols-2">
            <div className="rounded-card border border-line p-4">
              <p className="text-body font-semibold text-ink">{t("plan.formatsTitle")}</p>
              <p className="mt-1 text-small text-muted">{t("plan.formatsText")}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {SUGGESTED_FORMATS.map((label) => {
                  const on = formats.some((format) => format.label.toLocaleLowerCase("de") === label.toLocaleLowerCase("de"));
                  return on ? (
                    <span key={label} className="inline-flex min-h-9 items-center rounded-full border border-violet-500 bg-violet-50 px-3 text-small font-semibold text-violet-900">✓ {label}</span>
                  ) : (
                    <form key={label} action={saveEventFormatAction}>
                      <input type="hidden" name="orgId" value={org.id} />
                      <input type="hidden" name="back" value="setup" />
                      <input type="hidden" name="label" value={label} />
                      <SubmitButton label={label} pendingLabel="…" className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface px-3 text-small font-medium text-ink-soft hover:bg-page" />
                    </form>
                  );
                })}
                {formats
                  .filter((format) => !SUGGESTED_FORMATS.some((label) => label.toLocaleLowerCase("de") === format.label.toLocaleLowerCase("de")))
                  .map((format) => <span key={format.formatId} className="inline-flex min-h-9 items-center rounded-full border border-violet-500 bg-violet-50 px-3 text-small font-semibold text-violet-900">✓ {format.label}</span>)}
              </div>
              <form action={saveEventFormatAction} className="mt-3 flex gap-2">
                <input type="hidden" name="orgId" value={org.id} />
                <input type="hidden" name="back" value="setup" />
                <label className="min-w-0 flex-1">
                  <span className="sr-only">{t("plan.ownFormat")}</span>
                  <input name="label" required maxLength={60} placeholder={t("plan.ownFormat")} className="min-h-10 w-full rounded-control border border-line px-3 text-body" />
                </label>
                <SubmitButton label={t("plan.add")} pendingLabel="…" className="inline-flex min-h-10 items-center rounded-control border border-dashed border-violet-300 px-3 text-small font-semibold text-action-ink" />
              </form>
            </div>
            <div className="rounded-card border border-line p-4">
              <p className="text-body font-semibold text-ink">{t("plan.datesTitle")}</p>
              <p className="mb-3 mt-1 text-small text-muted">{t("plan.datesText")}</p>
              <PlanEventList orgId={org.id} today={berlinToday()} formats={formats} back="setup" />
            </div>
          </div>
        ) : null}

        <div className="flex items-start gap-3 rounded-card bg-page px-4 py-3.5">
          <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-violet-100 text-small font-bold text-action-ink">i</span>
          <p className="text-body leading-6 text-ink-soft">
            {t("whereLater")}{" "}
            <Link href={stepHref(current, org.id)} className="font-semibold text-action-ink underline underline-offset-4 hover:text-violet-950">{t(`steps.${current}.place`)}</Link>. {currentState === "done" ? t("isDone") : t("doneWhen", { when: t(`steps.${current}.doneWhen`) })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
          {index > 0 ? <Link href={href(items[index - 1].key)} className="inline-flex min-h-12 items-center rounded-control px-3 text-small font-semibold text-ink-soft hover:bg-page">← {t("prevStep")}</Link> : null}
          <span className="flex-1" />
          {currentState !== "done" && currentState !== "skipped" ? (
            <form action={skipSetupStepAction}>
              <input type="hidden" name="orgId" value={org.id} />
              <input type="hidden" name="step" value={current} />
              <SubmitButton label={t("skip")} pendingLabel="…" className="inline-flex min-h-12 items-center rounded-control border border-line bg-surface px-4 text-small font-semibold text-ink-soft hover:bg-page" />
            </form>
          ) : null}
          {/* Schritte mit eigener Stelle: offen "Jetzt machen", erledigt "Ansehen oder aendern" - immer direkt zum Feld, nie nur ein Hinweis (16.12.2026). */}
          {current !== "plan" && current !== "people" && current !== "sidebar" ? (
            currentState === "done" ? (
              <Link href={stepHref(current, org.id)} data-setup-edit className="inline-flex min-h-12 items-center rounded-control border border-line bg-surface px-5 text-body font-semibold text-ink-soft hover:bg-page">{t("editNow")}</Link>
            ) : (
              <Link href={stepHref(current, org.id)} className="brand-cta inline-flex min-h-12 items-center rounded-control px-5 text-body font-semibold">{t("doNow")}</Link>
            )
          ) : null}
          {index + 1 < items.length ? (
            <Link href={href(items[index + 1].key)} className={`inline-flex min-h-12 items-center rounded-control px-5 text-body font-semibold ${currentState === "done" || current === "plan" || current === "people" || current === "sidebar" ? "brand-cta" : "border border-line bg-surface text-ink-soft hover:bg-page"}`}>{t("nextStep")} →</Link>
          ) : (
            <SetupSessionEnd href="/advisor/dashboard" className="brand-cta inline-flex min-h-12 items-center rounded-control px-5 text-body font-semibold">{t("toStart")}</SetupSessionEnd>
          )}
        </div>
        {currentState === "done" ? <p className="-mt-2 text-small font-semibold text-emerald-800">✓ {t("doneShort")}</p> : null}
        <p className="text-small text-muted">{t("anytime")}</p>
        <SetupSessionWriter session={{ orgId: org.id, kind: setup.isOwner ? "owner" : "member", step: current }} />
      </section>
    </main>
  );
}
