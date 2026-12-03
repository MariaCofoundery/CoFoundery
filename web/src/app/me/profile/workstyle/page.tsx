import Link from "next/link";
import { FeedbackMoment } from "@/features/feedback/FeedbackMoment";
import { notFound, redirect } from "next/navigation";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import {
  getProductWorkstyle,
  getProductSnapshot,
} from "@/features/reporting/workstyle/data";
import { saveProductSnapshot } from "@/features/reporting/workstyle/actions";
import { IndividualWorkstyle } from "@/features/reporting/workstyle/IndividualWorkstyle";
import {
  PRODUCT_ITEMS,
  isOlderWorkstyleProfile,
  type ProductProfile,
} from "@/features/reporting/workstyle/model";
import { getShareState } from "@/features/instruments/align/shareData";
import { ShareForm } from "@/features/instruments/align/ShareForm";
import { PrintReportButton } from "@/features/reporting/PrintReportButton";
import { CURRENT_WORKSTYLE_HREF } from "@/features/instruments/workstyle/current";
import { getTeamLabel } from "@/features/teams/TeamPageHeader";
import { getTranslations } from "next-intl/server";
import { getRequestLocale as getLocale } from "@/i18n/getLocale";
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("report.workstyle");
  return { title: t("individualTitle"), robots: { index: false, follow: false } };
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ snapshot?: string; error?: string; ansicht?: string }>;
}) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect("/login?next=%2Fme%2Fprofile%2Fworkstyle");
  const client = await createClient();
  const query = await searchParams;
  const t0 = await getTranslations("report.workstyle");
  const [current, shares, memberships, teamShares] = await Promise.all([
    getProductWorkstyle(client, user.id),
    getShareState(user.id, "workstyle", null),
    client.from("founder_team_members").select("team_id").eq("user_id", user.id),
    client.from("team_shares").select("team_id").eq("owner_user_id", user.id).is("revoked_at", null),
  ]);
  // Phase 11.7B: Mit Teams wird einmal je Team geteilt - auf der Teamseite.
  const sharedTeams = new Set((teamShares.data ?? []).map((row) => row.team_id as string));
  const teams = await Promise.all(
    (memberships.data ?? []).map(async (row) => ({
      id: row.team_id as string,
      label: (await getTeamLabel(client, row.team_id as string)) ?? t0("teamFallbackName"),
      shared: sharedTeams.has(row.team_id as string),
    })),
  );
  const snapshot = query.snapshot
    ? await getProductSnapshot<ProductProfile>(client, query.snapshot)
    : null;
  if (query.snapshot && (!snapshot || snapshot.input.person_id !== user.id))
    notFound();
  const profile = snapshot?.input ?? current;
  // Seit v4: Ein Profil der frueheren Fassung sieht nur die Person selbst. Es
  // laesst sich nicht teilen und zaehlt nicht fuer Teams oder FIND.
  // Die aktuelle Fassung hat keinen Forschungsteil, daher kein Forschungsangebot.
  const older = profile ? isOlderWorkstyleProfile(profile) : false;
  const [t, locale] = await Promise.all([getTranslations("report.workstyle"), getLocale()]);
  // Ausfuehrliche Fassung: alle Einzelantworten aufgeklappt und im Druck enthalten.
  const full = query.ansicht === "ausfuehrlich";
  const viewHref = (nextFull: boolean) => {
    const params = new URLSearchParams();
    if (query.snapshot) params.set("snapshot", query.snapshot);
    if (nextFull) params.set("ansicht", "ausfuehrlich");
    const qs = params.toString();
    return `/me/profile/workstyle${qs ? `?${qs}` : ""}`;
  };
  return (
    <main className="ws-report mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-6">
      <Link className="ws-no-print inline-flex min-h-11 items-center text-sm font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline" href="/me/profile">
        ← {t("backToProfile")}
      </Link>
      <header className="mb-6 mt-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("individualTitle")}</h1>
      </header>
      {profile ? (
        <>
          <div className="ws-no-print mb-7 flex flex-wrap items-center gap-4">
            {/* Meine Antworten (03.12.2026): als eigene Seite, gut sichtbar. Nur fuer das aktuelle Profil, nicht fuer einen festgehaltenen Stand. */}
            {!snapshot ? (
              <Link className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800" href="/me/profile/workstyle/antworten" data-my-answers>
                {t("answersLink")}
              </Link>
            ) : null}
            <PrintReportButton label={t("print")} />
            <Link className="text-sm underline" href={viewHref(!full)}>
              {full ? t("compactVersion") : t("fullVersion")}
            </Link>
            {!snapshot && (
              <form action={saveProductSnapshot.bind(null, null)}>
                <button className="min-h-11 rounded-lg border px-4">
                  {t("snapshot")}
                </button>
              </form>
            )}
          </div>
          {full && <p className="mb-5 text-sm text-slate-500">{t("fullVersionNote")}</p>}
          {query.error && <p role="alert">{t("snapshotError")}</p>}
          {snapshot && (
            <p className="mb-5 text-sm">
              {t("snapshotSaved", {
                date: new Date(snapshot.generated_at).toLocaleString(locale === "en" ? "en-US" : "de-DE"),
              })}
            </p>
          )}
          {older && (
            <section aria-labelledby="ws-older-version" className="ws-no-print mb-7 rounded-2xl border border-amber-200 bg-amber-50/60 p-5 sm:p-6">
              <h2 id="ws-older-version" className="text-lg font-semibold text-slate-950">{t("olderVersion.title")}</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-700">{t("olderVersion.body")}</p>
              <Link className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 font-semibold text-white" href={CURRENT_WORKSTYLE_HREF}>
                {t("olderVersion.cta")}
              </Link>
            </section>
          )}
          <IndividualWorkstyle locale={locale} profile={profile} full={full} sheet />
          {/* Schneller Moment: nach dem eigenen Bericht - einmal fragen, ob er geholfen hat. */}
          {!older ? <FeedbackMoment moment="workstyle_report" /> : null}
          {!older && <section id="freigaben" aria-labelledby="ws-sharing-title" className="ws-no-print mt-10 scroll-mt-28 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 id="ws-sharing-title" className="text-xl font-semibold text-slate-950">{t("sharing.title")}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{t("sharing.intro")}</p>
            {teams.length > 0 ? (
              <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
                {teams.map((team) => (
                  <li key={team.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-slate-900">{team.label}</span>
                      <span className={`text-sm ${team.shared ? "text-emerald-800" : "text-slate-500"}`}>
                        {team.shared ? `✓ ${t("sharing.shared")}` : `○ ${t("sharing.notShared")}`}
                      </span>
                    </span>
                    <Link href={`/teams/${encodeURIComponent(team.id)}#teamfreigabe`} className="inline-flex min-h-11 items-center text-sm font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-950">
                      {t("sharing.manage")}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-600">{t("sharing.noTeams")}</p>
            )}
            <details className="mt-5">
              <summary className="cursor-pointer text-sm font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-accent)] focus-visible:ring-offset-2">
                {t("sharing.individualTitle")}
              </summary>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">{t("sharing.individualIntro")}</p>
              <div className="mt-4">
                <ShareForm
                  scope="workstyle"
                  ventureId={null}
                  recipients={shares.recipients}
                  hiddenByRecipient={shares.hiddenByRecipient}
                  items={PRODUCT_ITEMS.map((i) => ({
                    itemId: i.item_key,
                    prompt: i.prompt,
                  }))}
                  label="Dein Arbeitsprofil"
                />
              </div>
            </details>
          </section>}
        </>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="max-w-2xl leading-7">{t("emptyIndividual")}</p>
          <Link
            className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 font-semibold text-white"
            href={CURRENT_WORKSTYLE_HREF}
          >
            {t("emptyIndividualCta")}
          </Link>
        </section>
      )}
    </main>
  );
}
