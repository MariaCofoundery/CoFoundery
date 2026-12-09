import { getTeamStrengthsOverview } from "@/features/teams/teamStrengthsData";
import { TeamDepthNav } from "@/features/teams/TeamDepthNav";
import { getTeamValues } from "@/features/values/valuesData";
import { buildTeamValuesReport, type ValueKey } from "@/features/values/valuesModel";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { TeamUnavailable } from "@/features/access/TeamUnavailable";
import { getRequestLocale } from "@/i18n/getLocale";
import { TeamLangbericht } from "@/features/reporting/langbericht/TeamLangbericht";
import { loadBetaClarifyItems } from "@/features/modules/ventureBeta/clarify";
import { BETA_BLOCKS } from "@/features/modules/ventureBeta/registry";
import type { AppLocale } from "@/i18n/config";
import { getProductTeam } from "@/features/reporting/workstyle/data";
import { getEcTeam } from "@/features/reporting/emotional/teamData";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Der Team-Langbericht: "Euer Zusammenspiel" als ausfuehrliches Dokument. Dieselben Quellen und dieselbe Freigabe wie der Teambericht
 * (`getProductTeam` liefert nur, was alle Mitglieder geteilt haben); nur fuer Mitglieder - Advisors haben ihren eigenen Weg.
 * Noindex: ein persoenliches Dokument.
 */
export async function generateMetadata() {
  const t = await getTranslations("report.workstyle");
  return { title: t("teamTitle"), robots: { index: false, follow: false } };
}

export default async function TeamLangberichtPage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ art?: string }>;
}) {
  const { teamId } = await params;
  const query = await searchParams;
  const base = `/teams/${encodeURIComponent(teamId)}`;
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`${base}/langbericht`, {}));

  const client = await createClient();
  const [current, { data: membership }, locale] = await Promise.all([
    getProductTeam(client, teamId),
    client.from("founder_team_members").select("team_id").eq("team_id", teamId).eq("user_id", user.id).maybeSingle(),
    getRequestLocale(),
  ]);
  if (!current) return <TeamUnavailable teamId={teamId} />;
  // Nicht-Mitglieder und ein noch nicht gemeinsam auswertbares Team landen im Teambericht, der den Grund erklaert.
  if (!membership || current === "not_ready") redirect(`${base}/workstyle`);

  const tBeta = await getTranslations("ventureBeta");
  const clarify = await loadBetaClarifyItems(client, teamId, locale as AppLocale).catch(() => ({ status: "waiting" as const }));
  const venture =
    clarify.status === "ready"
      ? {
          status: "ready" as const,
          hours: clarify.hours,
          hoursGrid: clarify.hoursGrid,
          blocks: BETA_BLOCKS.flatMap((block) => {
            const items = clarify.items.filter((item) => item.blockKey === block.key);
            return items.length ? [{ key: block.key, title: (tBeta as unknown as (k: string) => string)(`blocks.${block.key}.title`), items }] : [];
          }),
        }
      : { status: "waiting" as const };

  const strengthsOverview = await getTeamStrengthsOverview(client, teamId).catch(() => null);
  const strengths = strengthsOverview ? { people: strengthsOverview.people, ownShared: strengthsOverview.ownShared } : null;

  // Werte: nur wer mit diesem Team geteilt hat (eigene Freigabe), Fragen nach denselben Regeln wie /teams/[id]/werte.
  const [tValues, tValueNames, valueData] = await Promise.all([getTranslations("teams.values"), getTranslations("profile.values"), getTeamValues(client, teamId).catch(() => null)]);
  const values = valueData
    ? buildTeamValuesReport(valueData, (key: ValueKey) => tValueNames(`names.${key}`), {
        someone: tValues("someone"),
        questionShared: (value) => tValues("questionShared", { value }),
        questionSingle: (value) => tValues("questionSingle", { value }),
        questionGeneral: tValues("questionGeneral"),
      })
    : null;

  // Emotionale Kompetenzen (Paket 2): nur ueber get_ec_team (gegenseitig je Bereich); null = noch nichts zu sehen.
  const ecTeam = await getEcTeam(client, teamId).catch(() => null);

  const latest = current.people.map((person) => person.workstyle.completed_at).sort().at(-1) ?? null;
  const asOf = latest
    ? new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Europe/Berlin" }).format(new Date(latest))
    : null;

  return (
    <main className="report-print-root mx-auto min-h-screen w-full max-w-6xl px-4 py-8 sm:px-6 print:max-w-none print:px-0 print:py-0">
      <div className="ws-no-print mb-6">
        <TeamDepthNav teamId={teamId} current="full" locale={locale} />
      </div>
      <TeamLangbericht
        team={current}
        locale={locale}
        asOf={asOf}
        startupType={query.art ?? null}
        typeHref={(id) => `${base}/langbericht${id ? `?art=${encodeURIComponent(id)}` : ""}#s4`}
        backHref={`${base}/workstyle`}
        reportHref={`${base}/workstyle`}
        venture={venture}
        ventureHref={`${base}/vorhaben-beta`}
        strengths={strengths}
        strengthsHref={`${base}/staerken`}
        values={values}
        valuesHref={`${base}/werte`}
        ecTeam={ecTeam}
      />
    </main>
  );
}
