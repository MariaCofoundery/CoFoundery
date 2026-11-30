import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { TeamUnavailable } from "@/features/access/TeamUnavailable";
import { getRequestLocale } from "@/i18n/getLocale";
import { TeamLangbericht } from "@/features/reporting/langbericht/TeamLangbericht";
import { getProductTeam } from "@/features/reporting/workstyle/data";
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

  const latest = current.people.map((person) => person.workstyle.completed_at).sort().at(-1) ?? null;
  const asOf = latest
    ? new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Europe/Berlin" }).format(new Date(latest))
    : null;

  return (
    <main className="report-print-root mx-auto min-h-screen w-full max-w-5xl px-4 py-8 sm:px-6 print:max-w-none print:px-0 print:py-0">
      <TeamLangbericht
        team={current}
        locale={locale}
        asOf={asOf}
        startupType={query.art ?? null}
        typeHref={(id) => `${base}/langbericht${id ? `?art=${encodeURIComponent(id)}` : ""}#s4`}
        backHref={`${base}/workstyle`}
        reportHref={`${base}/workstyle`}
      />
    </main>
  );
}
