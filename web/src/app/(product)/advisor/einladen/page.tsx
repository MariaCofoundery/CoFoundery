import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { AdvisorPageHeader } from "@/features/advisor/AdvisorPageHeader";
import { getDashboardRoleViews } from "@/features/dashboard/dashboardRoleData";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { PersonInviteSection, type PersonInvite } from "@/features/advisor/PersonInviteSection";
import { getMyAdvisorOrgs } from "@/features/advisor/orgData";
import { AdvisorTeamInviteForm } from "@/features/dashboard/AdvisorTeamInviteForm";
import { InviteLinkPanel } from "@/features/personalInvite/InviteLinkPanel";
import { getMyInviteLink } from "@/features/personalInvite/inviteLinkData";

/**
 * Einladen - "Wen willst du einladen?" (Etappe 1, 18.12.2026). Ein Ort fuer die Wege:
 *   person    ein Team begleiten: Anfrage per E-Mail (Datenfreigabe, wie bisher)
 *   network   Gruendende ins Netzwerk: der persoenliche Link, ohne jede Datenanfrage
 *   colleague Kolleg:innen als Advisor: derselbe Link; vor der Sichtbarkeit laedt Maria zum Gespraech ein
 *   round     Team befragen (Team-Runde, wie bisher)
 *   program   Teams ins Programm (Organisationen, wie bisher)
 * Zu jedem steht, was die eingeladene Seite sieht. Der Link zeigt Einladenden nur Klicks und Anmeldungen (ab drei).
 */
// "team" (zwei Gruendende als Paar) bleibt als alte Ansicht ueber ?art=team erreichbar, steht aber nicht mehr in der Auswahl:
// Wer ein Team begleitet, laedt dessen Mitglieder einzeln ein.
const WAYS = ["person", "network", "colleague", "round", "program"] as const;
type Way = (typeof WAYS)[number] | "team";
const ART: Record<string, Way> = { person: "person", team: "team", runde: "round" };

export default async function AdvisorInvitePage({
  searchParams,
}: {
  searchParams?: Promise<{ art?: string; error?: string; notice?: string; count?: string; failed?: string }>;
}) {
  const query = (await searchParams) ?? {};
  // Rueckmeldungen der Personen-Einladung (?error=, ?notice=) fuehren zurueck in diese Ansicht.
  const art: Way | null = ART[query.art ?? ""] ?? (query.error || query.notice ? "person" : null);
  const t = await getTranslations("advisor.area");
  const tIntake = await getTranslations("intake");
  const tInvites = await getTranslations("advisor.personInvites");
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/advisor/einladen"));

  const client = await createClient();
  const [roleViews, orgs, inviteRows, inviteLink] = await Promise.all([
    getDashboardRoleViews(user.id),
    getMyAdvisorOrgs(client),
    client
      .from("advisor_person_invites")
      .select("id, invitee_email, status, scopes")
      .order("created_at", { ascending: false })
      .limit(50),
    getMyInviteLink(client),
  ]);
  if (!roleViews.hasAdvisor) redirect("/dashboard");

  const personInvites: PersonInvite[] = (
    (inviteRows.data ?? []) as { id: string; invitee_email: string; status: string; scopes: string[] }[]
  ).map((row) => ({ id: row.id, inviteeEmail: row.invitee_email, status: row.status, scopes: row.scopes ?? [] }));

  const ownedOrg = orgs.find((org) => org.rights.teams && org.status === "active") ?? null;
  const isOwner = ownedOrg !== null;
  const WAY_ICON: Record<Way, React.ReactNode> = {
    person: (
      <>
        <circle cx="12" cy="8" r="3.4" />
        <path d="M5 19.5c.7-3.6 3.6-5.5 7-5.5s6.3 1.9 7 5.5" />
      </>
    ),
    team: (
      <>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5" />
        <circle cx="17" cy="9" r="2.4" />
        <path d="M16.5 14.2c2.4.2 4 1.7 4.5 4.3" />
      </>
    ),
    network: (
      <>
        <circle cx="12" cy="12" r="3" />
        <circle cx="5.5" cy="6.5" r="2" />
        <circle cx="18.5" cy="6.5" r="2" />
        <circle cx="12" cy="19.5" r="2" />
        <path d="M10 10.2L6.8 8M14 10.2l3.2-2.2M12 15v2.5" />
      </>
    ),
    colleague: (
      <>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5" />
        <path d="M18 8v6M15 11h6" />
      </>
    ),
    round: (
      <>
        <rect x="4" y="5.5" width="16" height="14" rx="3" />
        <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
      </>
    ),
    program: <path d="M6 20V4.5M6 5h11l-2.2 3.5L17 12H6" />,
  };
  const wayHref: Record<Way, string> = {
    person: "/advisor/einladen?art=person",
    team: "/advisor/einladen?art=team",
    network: "/advisor/einladen",
    colleague: "/advisor/einladen",
    round: "/advisor/einladen?art=runde",
    // Mit der Organisation, die man fuehrt - sonst landete man bei mehreren in der ersten nach Namen.
    program: ownedOrg ? `/advisor/organisation?org=${ownedOrg.id}&tab=enroll` : "/advisor/organisation?tab=enroll",
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <AdvisorPageHeader eyebrow={t("eyebrow")} title={t("invite.title")} text={art ? t(`invite.ways.${art}.title`) : t("invite.text")} />

      {art === null ? (
        <ul className="mt-7 grid gap-4 sm:grid-cols-2">
          {WAYS.map((way) => {
            const blocked = way === "program" && !isOwner;
            return (
              <li key={way} className="flex flex-col rounded-card border border-line bg-surface p-5 sm:p-6">
                <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-card bg-violet-100 text-action-ink">
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    {WAY_ICON[way]}
                  </svg>
                </span>
                <h2 className="mt-4 text-heading font-semibold text-ink">{t(`invite.ways.${way}.title`)}</h2>
                <p className="mt-1 text-body text-muted">{t(`invite.ways.${way}.text`)}</p>
                <p className="mt-2 text-xs leading-5 text-muted">{t(`invite.ways.${way}.sees`)}</p>
                <div className="mt-auto pt-4">
                  {way === "network" ? (
                    // Der persoenliche Link mit Kopieren, Teilen, Namensschalter und den zwei Zahlen (nie Namen, nie "aktiv").
                    <InviteLinkPanel link={inviteLink} />
                  ) : way === "colleague" ? (
                    // Derselbe Link; vor der Sichtbarkeit als Advisor laedt Maria zum Gespraech ein.
                    <InviteLinkPanel link={inviteLink} copyOnly withStats={false} />
                  ) : blocked ? (
                    <p className="text-xs leading-5 text-muted">{t("invite.programOwnerOnly")}</p>
                  ) : (
                    <Link href={wayHref[way]} className="brand-cta inline-flex min-h-11 items-center rounded-control px-5 text-small font-semibold">
                      {t(`invite.ways.${way}.cta`)}
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-6 grid gap-6">
          <Link href="/advisor/einladen" className="inline-flex min-h-11 w-fit items-center text-small font-semibold text-action-ink underline-offset-4 hover:underline">
            ← {t("invite.back")}
          </Link>
          {art === "person" && query.notice === "invited" ? (
            <p role="status" className="rounded-card border border-emerald-200 bg-emerald-50 px-4 py-3 text-body text-emerald-900">
              {tInvites("noticeInvited", { count: Math.max(1, Number(query.count) || 1) })}
              {Number(query.failed) > 0 ? ` ${tInvites("noticeFailed", { failed: Number(query.failed) })}` : ""}
            </p>
          ) : null}
          {art === "person" && query.error ? (
            <p role="alert" className="rounded-card border border-rose-200 bg-rose-50 px-4 py-3 text-body text-rose-800">
              {query.error === "email" ? tInvites("errorEmail") : query.error === "scopes" ? tInvites("errorScopes") : tInvites("errorCreate")}
            </p>
          ) : null}
          {art === "person" ? <PersonInviteSection invites={personInvites} orgs={orgs} /> : null}
          {art === "team" ? (
            <section id="team-invite">
              <AdvisorTeamInviteForm />
            </section>
          ) : null}
          {art === "round" ? (
            <section
              id="team-round"
              aria-labelledby="team-round-title"
              className="rounded-card border border-line bg-surface p-5 sm:p-7"
            >
              <h2 id="team-round-title" className="text-xl font-semibold text-ink">{t("invite.roundTitle")}</h2>
              <p className="mt-2 max-w-2xl text-body text-muted">{tIntake("intro")}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href="/advisor/intake/new" className="brand-cta inline-flex min-h-11 items-center rounded-control px-5 text-small font-semibold">
                  {t("invite.roundCta")}
                </Link>
                <Link href="/team-intake" className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-4 text-small font-semibold text-ink-soft hover:bg-page">
                  {t("invite.roundList")}
                </Link>
              </div>
            </section>
          ) : null}
        </div>
      )}
    </main>
  );
}
