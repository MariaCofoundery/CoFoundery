
import { createClient } from "@/lib/supabase/server";
import { hasProfileRole, normalizeProfileRoles } from "@/features/profile/profileRoles";
import { getProfileBasicsRow } from "@/features/profile/profileData";
import { type OrgRights, type OrgRole, orgRoleOf, parseOverrides, rightsOf } from "@/features/advisor/orgRights";

/** Eine Organisation der Person: Rolle und Rechte steuern, was die Seitenleiste anbietet. */
/** `features`: eingeschaltete Bereiche (orgFeatures) - die Leiste zeigt ausgeschaltete Reiter nicht als Unterpunkt (17.12.2026). */
export type AdvisorOrgListEntry = { id: string; name: string; isOwner?: boolean; role?: OrgRole; rights?: OrgRights; features?: string[] };

export type DashboardRoleKey = "founder" | "advisor";

export type DashboardRoleViews = {
  hasFounder: boolean;
  hasAdvisor: boolean;
  roles: DashboardRoleKey[];
  /** Namen der Organisationen, in denen die Person aktiv Mitglied ist (leer, wenn keine). */
  advisorOrgNames?: string[];
  /** Einzige Organisation, in der die Person allein aktiv ist: im Menue "Mein Programm" statt Organisationsname. */
  advisorSoloOrg?: boolean;
  /** Dieselben Organisationen mit Kennung, nach Namen sortiert - fuer den Programm-Umschalter in der Seitenleiste. */
  /** `isOwner`: Admin. `role`/`rights`: was die Person in dieser Organisation darf (Anzeige - die Datenbank prueft es). */
  advisorOrgList?: AdvisorOrgListEntry[];
};

export type AdvisorDashboardProfile = {
  displayName: string | null;
  avatarId: string | null;
  avatarUrl: string | null;
};

export async function getDashboardRoleViews(userId: string): Promise<DashboardRoleViews> {
  const supabase = await createClient();
  const [profile, advisorOrgs] = await Promise.all([
    getProfileBasicsRow(supabase, userId).catch(() => null),
    listActiveAdvisorOrgs(supabase, userId),
  ]);

  const roles = normalizeProfileRoles(profile?.roles ?? null);
  const hasFounder = hasProfileRole(roles, "founder");
  const advisorOrgNames = advisorOrgs.names;
  const hasAdvisor =
    hasProfileRole(roles, "advisor") ||
    // Die fruehere Paar-Begleitung (relationship_advisors, Werkbuch-Advisor) zaehlt seit 28.12.2026 nicht mehr:
    // Dort gibt es nichts mehr zu sehen.
    // Wer einer Organisation angehoert, soll den Bereich dazu sehen, auch ohne
    // gewaehlte Advisor-Rolle. Das zeigt nur die Navigation und die
    // Organisationsseite; Einsicht in Personen oder Teams gibt es weiter nur
    // ueber deren Freigaben.
    advisorOrgNames.length > 0;

  return {
    hasFounder,
    hasAdvisor,
    roles,
    advisorOrgNames,
    advisorSoloOrg: advisorOrgs.solo,
    advisorOrgList: advisorOrgs.list,
  };
}

async function listActiveAdvisorOrgs(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
): Promise<{ names: string[]; solo: boolean; list: AdvisorOrgListEntry[] }> {
  try {
    const [{ data: memberRows }, { data: guestRows }] = await Promise.all([
      supabase.from("advisor_org_members").select("org_id, role, rights").eq("user_id", userId).eq("status", "active"),
      supabase.from("advisor_org_guests").select("org_id, rights").eq("user_id", userId).eq("status", "active"),
    ]);
    // Ein Gast steht in einer eigenen Tabelle und zaehlt wie ein Mitglied fuer die Navigation - mit engeren Rechten.
    const memberships = [
      ...(memberRows ?? []).map((row) => ({ org_id: row.org_id as string, role: orgRoleOf(row.role), rights: parseOverrides(row.rights) })),
      ...(guestRows ?? []).map((row) => ({ org_id: row.org_id as string, role: "guest" as OrgRole, rights: parseOverrides(row.rights) })),
    ];
    const orgIds = memberships.map((row) => row.org_id);
    if (orgIds.length === 0) return { names: [], solo: false, list: [] };
    const { data: orgs } = await supabase.from("advisor_orgs").select("id, name, features, program_success_enabled").in("id", orgIds);
    const names = (orgs ?? [])
      .map((org) => String(org.name ?? "").trim())
      .filter((name) => name.length > 0);
    const list = (orgs ?? [])
      .map((org): AdvisorOrgListEntry => {
        const mine = memberships.find((row) => row.org_id === org.id);
        const role = mine?.role ?? "advisor";
        const features = [...((org.features as string[] | null) ?? []), ...(org.program_success_enabled ? ["success"] : [])];
        return { id: String(org.id), name: String(org.name ?? "").trim(), isOwner: role === "owner", role, rights: rightsOf(role, mine?.rights), features };
      })
      .filter((org) => org.name.length > 0)
      .sort((a, b) => a.name.localeCompare(b.name, "de"));
    let solo = false;
    if (orgIds.length === 1 && memberships[0]?.role === "owner") {
      const { data: active } = await supabase
        .from("advisor_org_members")
        .select("user_id")
        .eq("org_id", orgIds[0])
        .eq("status", "active");
      solo = (active ?? []).length === 1;
    }
    return { names, solo, list };
  } catch {
    return { names: [], solo: false, list: [] };
  }
}

export async function getAdvisorDashboardProfile(userId: string): Promise<AdvisorDashboardProfile> {
  const supabase = await createClient();
  const profile = await getProfileBasicsRow(supabase, userId).catch(() => null);

  return {
    displayName: profile?.display_name?.trim() || null,
    avatarId: profile?.avatar_id?.trim() || null,
    avatarUrl: profile?.avatar_url?.trim() || null,
  };
}
