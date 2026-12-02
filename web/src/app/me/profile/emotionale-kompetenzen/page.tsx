import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { EcReportView } from "@/features/reporting/emotional/EcReportView";
import { EC_REPORT_HREF } from "@/features/instruments/emotional/current";
import { getMyEmotionalCompetence } from "@/features/instruments/emotional/data";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/** Ergebnis „Emotionale Kompetenzen“: nur fuer die Person selbst. Kein Teilen, kein FIND, keine Advisor oder Programme. */
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("emotional.report");
  return { title: t("title"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function EmotionalCompetenceReportPage() {
  const { data: { user } } = await getRequestUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(EC_REPORT_HREF)}`);
  const client = await createClient();
  // Nur fuer den Link der Vorschlaege ins Founder Setup: das eigene erste Team. Es wird nichts geteilt.
  const [locale, state, membership] = await Promise.all([
    getRequestLocale(),
    getMyEmotionalCompetence(),
    client.from("founder_team_members").select("team_id").eq("user_id", user.id).order("created_at").limit(1).maybeSingle(),
  ]);
  const teamId = (membership.data?.team_id as string | undefined) ?? null;
  const shared = teamId
    ? ((await client.from("ec_team_shares").select("id").eq("owner_user_id", user.id).eq("team_id", teamId).is("revoked_at", null).limit(1)).data ?? []).length > 0
    : false;
  return <EcReportView state={state} locale={locale === "en" ? "en" : "de"} teamId={teamId} sharedWithTeam={shared} />;
}
