import Link from "next/link";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AdvisorTeamNav } from "@/features/advisor/AdvisorTeamNav";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { PrintReportButton } from "@/features/reporting/PrintReportButton";
import {
  buildAdvisorReportHref,
  normalizeAdvisorTeamContext,
} from "@/features/reporting/advisorTeamTargets";
import {
  type FounderAlignmentWorkbookAdvisorFollowUp,
} from "@/features/reporting/founderAlignmentWorkbook";
import { getFounderAlignmentWorkbookPageData } from "@/features/reporting/founderAlignmentWorkbookData";
import {
  getWorkbookContent,
  resolveWorkbookContentSteps,
} from "@/features/reporting/workbookContent/workbookContent";
import { getRequestLocale } from "@/i18n/getLocale";
import { getRequestUser } from "@/lib/supabase/server";

type PageSearchParams = {
  invitationId?: string;
  teamContext?: string;
};

function resolveTeamContext(value: string | undefined) {
  return normalizeAdvisorTeamContext(value);
}

function teamContextLabel(teamContext: "pre_founder" | "existing_team", t: AdvisorT) {
  return teamContext === "existing_team"
    ? t("snapshot.teamContexts.existing")
    : t("snapshot.teamContexts.preFounder");
}

type AdvisorT = Awaited<ReturnType<typeof getTranslations>>;

function followUpLabel(value: FounderAlignmentWorkbookAdvisorFollowUp, t: AdvisorT) {
  if (value === "four_weeks") return t("snapshot.followUps.fourWeeks");
  if (value === "three_months") return t("snapshot.followUps.threeMonths");
  return t("snapshot.followUps.none");
}

function founderReactionLabel(
  value: "understood" | "open" | "in_clarification" | null,
  t: AdvisorT
) {
  if (value === "understood") return t("snapshot.founderResponse.understood");
  if (value === "open") return t("snapshot.founderResponse.open");
  if (value === "in_clarification") return t("snapshot.founderResponse.clarification");
  return t("snapshot.founderResponse.missing");
}

export default async function AdvisorSnapshotPage({
  searchParams,
}: {
  searchParams: Promise<PageSearchParams>;
}) {
  const params = await searchParams;
  const t = await getTranslations("advisor");
  const locale = await getRequestLocale();
  const invitationId = params.invitationId?.trim() || null;
  const requestedTeamContext = resolveTeamContext(params.teamContext);

  if (!invitationId) {
    redirect("/advisor/dashboard");
  }

  const {
    data: { user },
  } = await getRequestUser();

  if (!user) {
    redirect(buildLoginRedirectPath("/advisor/snapshot", { invitationId, teamContext: params.teamContext }));
  }

  const data = await getFounderAlignmentWorkbookPageData(invitationId, requestedTeamContext, {
    advisorContext: true,
  });
  const dashboardFallbackHref = "/advisor/begleitung";
  const reportHref =
    data.status === "ready"
      ? buildAdvisorReportHref(data.invitationId ?? invitationId, data.teamContext)
      : dashboardFallbackHref;

  if (data.status !== "ready") {
    return (
      <>
        <ProductNavigationOverride
          activeView="advisor"
          contextLabel={t("snapshot.context")}
          matchingHref={reportHref}
        />
        <main className="mx-auto min-h-screen w-full max-w-4xl px-6 py-16 md:px-10">
          <div className="rounded-[32px] border border-line bg-white/95 p-10 shadow-[0_16px_50px_rgba(15,23,42,0.05)]">
            <p className="text-micro text-muted">
              {t("snapshot.eyebrow")}
            </p>
            <h1 className="mt-4 text-title font-bold text-balance md:text-display">
              {t("snapshot.notAvailableTitle")}
            </h1>
            <p className="mt-4 text-body text-ink-soft">
              {t("snapshot.notAvailableText")}
            </p>
            <div className="mt-6">
              <Link
                href="/advisor/dashboard"
                className="inline-flex items-center rounded-control border border-line bg-surface px-4 py-2 text-small font-medium text-ink-soft transition-colors hover:bg-page"
              >
                {t("snapshot.backToDashboard")}
              </Link>
            </div>
          </div>
        </main>
      </>
    );
  }

  if (data.currentUserRole !== "advisor") {
    redirect("/dashboard");
  }

  const founderALabel = data.founderAName?.trim() || "Founder A";
  const founderBLabel = data.founderBName?.trim() || "Founder B";
  const focusSteps = resolveWorkbookContentSteps(
    getWorkbookContent(locale),
    data.showValuesStep
  )
    .filter((step) => data.highlights.prioritizedStepIds.includes(step.id))
    .slice(0, 3);

  return (
    <>
      <ProductNavigationOverride
        activeView="advisor"
        contextLabel={t("snapshot.context")}
        matchingHref={reportHref}
      />
      <main className="print-document-root mx-auto min-h-screen w-full max-w-5xl px-6 py-16 md:px-10">
        {data.invitationId ? (
          <AdvisorTeamNav invitationId={data.invitationId} teamContext={data.teamContext} active="snapshot" />
        ) : null}
        <div className="mb-8 flex flex-wrap items-center justify-end gap-3 print:hidden">
          <PrintReportButton
            label={t("snapshot.export")}
            eventName="advisor_snapshot_print_clicked"
            invitationId={data.invitationId}
            teamContext={data.teamContext}
            properties={{ followUp: data.workbook.advisorFollowUp }}
          />
        </div>

        <section className="rounded-[32px] border border-line bg-white/95 p-8 shadow-[0_16px_50px_rgba(15,23,42,0.05)] print:rounded-none print:border-none print:p-0 print:shadow-none">
        <header className="border-b border-line pb-8">
          <p className="text-micro text-muted">
            {t("snapshot.eyebrow")}
          </p>
          <h1 className="mt-3 text-title font-bold text-balance md:text-display">
            {founderALabel} x {founderBLabel}
          </h1>
          <div className="mt-4 flex flex-wrap gap-3">
            <span className="inline-flex rounded-full border border-[color:var(--brand-accent)]/18 bg-[color:var(--brand-accent)]/7 px-3 py-1 text-micro font-medium text-ink-soft">
              {teamContextLabel(data.teamContext, t)}
            </span>
            <span className="inline-flex rounded-full border border-line bg-page px-3 py-1 text-micro font-medium text-ink-soft">
              {followUpLabel(data.workbook.advisorFollowUp, t)}
            </span>
          </div>
          <p className="mt-4 max-w-3xl text-body text-ink-soft">
            {t("snapshot.intro")}
          </p>
        </header>

        <div className="mt-8 grid gap-5">
          <section className="rounded-card border border-line bg-page p-6">
            <p className="text-micro text-muted">{t("snapshot.focus.eyebrow")}</p>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <FocusCard
                title={t("snapshot.focus.first")}
                text={data.highlights.topStrength || t("snapshot.focus.empty")}
              />
              <FocusCard
                title={t("snapshot.focus.second")}
                text={
                  data.highlights.topComplementaryDynamic ||
                  t("snapshot.focus.empty")
                }
              />
              <FocusCard
                title={t("snapshot.focus.third")}
                text={data.highlights.topTension || t("snapshot.focus.empty")}
              />
            </div>
            {focusSteps.length > 0 ? (
              <div className="mt-5 rounded-card border border-line bg-white/90 p-4">
                <p className="text-small font-semibold text-ink">{t("snapshot.focus.prioritized")}</p>
                <ul className="mt-3 space-y-2 text-body text-ink-soft">
                  {focusSteps.map((step) => (
                    <li key={step.id}>• {step.title}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          <section className="rounded-card border border-[color:var(--brand-accent)]/16 bg-[color:var(--brand-accent)]/6 p-6">
            <p className="text-micro text-muted">{t("snapshot.advisorClosing.eyebrow")}</p>
            <div className="mt-4 grid gap-4">
              <FocusCard
                title={t("snapshot.advisorClosing.observations")}
                text={data.workbook.advisorClosing.observations || t("snapshot.advisorClosing.emptyObservations")}
              />
              <FocusCard
                title={t("snapshot.advisorClosing.questions")}
                text={data.workbook.advisorClosing.questions || t("snapshot.advisorClosing.emptyQuestions")}
              />
              <FocusCard
                title={t("snapshot.advisorClosing.nextSteps")}
                text={data.workbook.advisorClosing.nextSteps || t("snapshot.advisorClosing.emptyNextSteps")}
              />
            </div>
          </section>

          <section className="rounded-card border border-action/18 bg-action/6 p-6 text-white">
            <p className="text-micro text-muted">{t("snapshot.founderResponse.eyebrow")}</p>
            <p className="mt-3 text-small font-semibold text-ink">
              {founderReactionLabel(data.workbook.founderReaction.status, t)}
            </p>
            <p className="mt-2 whitespace-pre-line text-body text-ink-soft">
              {data.workbook.founderReaction.comment || t("snapshot.founderResponse.emptyComment")}
            </p>
          </section>
        </div>
        </section>
      </main>
    </>
  );
}

function FocusCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-card border border-line bg-white/92 p-4">
      <p className="text-micro text-muted">{title}</p>
      <p className="mt-2 whitespace-pre-line text-body text-ink-soft">{text}</p>
    </div>
  );
}
