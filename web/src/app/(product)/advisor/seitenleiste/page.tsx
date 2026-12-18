import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { getDashboardRoleViews } from "@/features/dashboard/dashboardRoleData";
import { NavSettings } from "@/features/navigation/workspace/NavSettings";
import { cookies } from "next/headers";
import { ACTIVE_ORG_COOKIE, parseActiveOrg } from "@/features/advisor/activeOrg";
import { loadNavPrefsForOrg } from "@/features/navigation/workspace/navPrefsData";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Die Seitenleiste anpassen (08.11.2026): ausblenden und sortieren, je Person; der Schnellzugriff je Organisation (15.12.2026) -
 * hier der der gewaehlten Organisation (dieselbe Wahl wie die Leiste: gemerkte Organisation, sonst die erste nach Namen). */
export default async function NavSettingsPage({ searchParams }: { searchParams?: Promise<{ fehler?: string }> }) {
  const query = (await searchParams) ?? {};
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/advisor/seitenleiste"));
  const client = await createClient();
  const [roleViews, cookieStore, t] = await Promise.all([getDashboardRoleViews(user.id), cookies(), getTranslations("navigation.settings")]);
  if (!roleViews.hasAdvisor) redirect("/dashboard");
  const orgs = roleViews.advisorOrgList ?? [];
  const activeId = parseActiveOrg(cookieStore.get(ACTIVE_ORG_COOKIE)?.value);
  const org = orgs.find((entry) => entry.id === activeId) ?? orgs[0] ?? null;
  const prefs = await loadNavPrefsForOrg(client, org?.id ?? null);
  return (
    <main className="work-ui mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <NavSettings hasOrg={(roleViews.advisorOrgNames ?? []).length > 0} prefs={prefs} orgId={org?.id ?? null} orgName={org?.name ?? null} error={query.fehler === "1"} />
      <Link href="/advisor/dashboard" className="mt-5 inline-flex min-h-11 items-center text-small font-semibold text-action-ink underline-offset-4 hover:underline">← {t("back")}</Link>
    </main>
  );
}
