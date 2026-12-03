import Link from "next/link";
import { TeamDetailsEditor } from "@/features/teams/TeamDetailsEditor";
import { getLocale, getTranslations } from "next-intl/server";
import { ProfileAvatar } from "@/features/profile/ProfileAvatar";
import { ventureHref, type TeamJourneyState } from "@/features/teams/TeamJourneyStatus";

type Member = { userId: string; displayName: string; avatarId?: string | null; avatarUrl?: string | null };
type StepKey = "work" | "venture" | "report" | "setup";
type Tone = "done" | "doing" | "open";

/**
 * Welche der drei Grundlagen gerade dran ist - dieselbe Reihenfolge wie der naechste Schritt im Kopf:
 * erst die eigene Arbeitsweise (und die Teamfreigabe), dann das Vorhaben, dann das Setup. Die Seite
 * hebt damit genau eine Karte hervor.
 */
export function teamFocus(journey: TeamJourneyState): "report" | "venture" | "setup" {
  if (journey.work !== "present") return "report";
  if (journey.venture !== "present") return "venture";
  if (journey.report === "shareMissing" || journey.report === "available") return "report";
  return "setup";
}

/**
 * Kopf der Teamseite: Menschen, ein naechster Schritt, vier Bereiche als Kacheln.
 * Zustaende stehen als Text UND Punkt (nie nur Farbe), es gibt keinen
 * gemeinsamen Fortschritt, keine Prozent und keine "x von y".
 */
export async function TeamOverview({
  teamId,
  title,
  teamName = null,
  teamDescription = null,
  nameChange = null,
  members,
  journey,
  canInvite,
}: {
  teamId: string;
  title: string;
  /** Der gesetzte Name (nicht der Ersatzname aus den Mitgliedern). */
  teamName?: string | null;
  teamDescription?: string | null;
  /** Letzte Namensaenderung (03.12.2026): eine leise Zeile fuer das Team, damit sich niemand wundert. */
  nameChange?: { previous: string; byUserId: string | null; at: string } | null;
  members: Member[];
  journey: TeamJourneyState;
  canInvite: boolean;
}) {
  const t = await getTranslations("teams.homebase");
  const locale = await getLocale();
  const team = encodeURIComponent(teamId);
  // Nur eine Aenderung der letzten 30 Tage; die Person nur beim Namen, wenn sie noch im Team ist.
  const changedBy = nameChange?.byUserId ? members.find((member) => member.userId === nameChange.byUserId)?.displayName || null : null;
  const recent = nameChange ? Date.now() - new Date(nameChange.at).getTime() < 30 * 86_400_000 : false;
  const changeDate = nameChange ? new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { day: "numeric", month: "long", timeZone: "Europe/Berlin" }).format(new Date(nameChange.at)) : "";
  const changeNote =
    nameChange && recent
      ? t(teamName ? "nameChanged" : "nameRemoved", { who: changedBy ?? t("nameChangedSomeone"), from: nameChange.previous, to: teamName ?? "", date: changeDate })
      : null;
  const href: Record<StepKey, string> = {
    work: "/me/profile/workstyle",
    venture: ventureHref(teamId, journey.venture),
    report: `/teams/${team}/workstyle`,
    setup: `/teams/${team}/setup`,
  };
  const tone: Record<StepKey, Tone> = {
    work: journey.work === "present" ? "done" : journey.work === "inProgress" ? "doing" : "open",
    venture: journey.venture === "present" ? "done" : journey.venture === "inProgress" ? "doing" : "open",
    report: journey.report === "available" ? "done" : journey.report === "shareMissing" ? "doing" : "open",
    setup: journey.setup === "confirmed" ? "done" : journey.setup === "open" || journey.setup === "unavailable" ? "open" : "doing",
  };
  // Der naechste Schritt: der erste Bereich, der noch nicht steht.
  const next: { key: string; href: string } =
    tone.work !== "done"
      ? { key: "work", href: href.work }
      : tone.venture !== "done"
        ? { key: "venture", href: href.venture }
        : journey.report === "shareMissing"
          ? { key: "share", href: "#teamfreigabe" }
          : journey.report === "available"
            ? { key: "report", href: href.report }
            : { key: "setup", href: href.setup };

  return (
    <>
      <section className="brand-panel relative mt-5 grid items-center gap-6 overflow-hidden rounded-[28px] px-6 py-8 sm:px-9 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" aria-labelledby="team-title">
        <span aria-hidden="true" className="orb -top-14 left-1/2 hidden h-44 w-44 md:block" />
        <div className="min-w-0">
          <p className="text-[13px] font-semibold uppercase tracking-[0.1em] text-white opacity-90">{t("eyebrow")}</p>
          <h1 id="team-title" className="mt-1 break-words text-[32px] font-semibold leading-tight sm:text-4xl">{title}</h1>
          <div className="mt-1">
            <TeamDetailsEditor
              teamId={teamId}
              displayName={title}
              name={teamName}
              description={teamDescription}
              returnTo={`/teams/${encodeURIComponent(teamId)}`}
              tone="brand"
              summary={<span className="inline-flex min-h-10 items-center text-sm text-white underline underline-offset-4">{t("editDetails")}</span>}
            />
          </div>
          {changeNote ? <p className="mt-2 max-w-xl text-[13px] leading-5 text-white opacity-90" data-team-name-change>{changeNote}</p> : null}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
            <ul className="flex -space-x-2">
              {members.map((member) => (
                <li key={member.userId} title={member.displayName}>
                  <ProfileAvatar
                    displayName={member.displayName}
                    avatarId={member.avatarId}
                    imageUrl={member.avatarUrl}
                    alt={member.displayName}
                    className="h-11 w-11 rounded-full border-2 border-white object-cover"
                    fallbackClassName="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-white/90 text-sm font-semibold text-violet-800"
                  />
                </li>
              ))}
            </ul>
            <p className="text-[15px] text-white">{members.map((member) => member.displayName).join(" · ")}</p>
            {canInvite ? (
              <Link href={`/invite/new?team=${team}`} className="text-sm font-semibold text-white underline underline-offset-4">
                {t("membersInvite")}
              </Link>
            ) : null}
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2.5 rounded-[22px] bg-white p-5 text-[#0b1f3a]">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#4a2fb8]">{t("overview.nextStep")}</p>
          <p className="text-[21px] font-semibold leading-tight">{t(`overview.next.${next.key}`)}</p>
          <div>
            <Link
              href={next.href}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] px-[18px] text-[15px] font-semibold text-white hover:opacity-90"
            >
              {t("overview.go")}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
