import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { revokeFounderTeamInviteLinkAction } from "@/features/teams/inviteLinks/inviteLinkActions";
import { inviteLinkStatus, type TeamInviteLink } from "@/features/teams/inviteLinks/inviteLinkModel";
import { SubmitButton } from "@/features/ui/SubmitButton";

/**
 * Einladungslinks des Teams (17.12.2026): Das Team sieht, welche Links offen sind, welche eingeloest wurden (und ob die Person schon
 * beigetreten ist) und zieht offene zurueck. Der Link selbst steht hier nicht - er ist nur beim Erzeugen zu sehen. Ohne Links nichts.
 */
export async function TeamInviteLinks({
  teamId,
  links,
  memberNames,
  locale,
  canInvite,
  error = false,
}: {
  teamId: string;
  links: TeamInviteLink[];
  memberNames: Record<string, string>;
  locale: "de" | "en";
  canInvite: boolean;
  error?: boolean;
}) {
  if (links.length === 0) return null;
  const t = await getTranslations("teams.inviteLinks");
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale === "en" ? "en-GB" : "de-DE", { day: "numeric", month: "long", timeZone: "Europe/Berlin" });
  const now = new Date();
  return (
    <section id="einladen" aria-labelledby="team-invite-links-title" className="mt-5 scroll-mt-24 rounded-card border border-line bg-surface p-5 sm:p-6" data-team-invite-links>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="team-invite-links-title" className="text-small font-semibold text-muted">{t("title")}</h2>
        {canInvite ? (
          <Link href={`/invite/new?team=${encodeURIComponent(teamId)}`} className="inline-flex min-h-10 items-center rounded-control border border-violet-300 px-3 text-small font-semibold text-action-ink hover:bg-violet-50">
            + {t("new")}
          </Link>
        ) : null}
      </div>
      {error ? <p role="alert" className="mt-3 rounded-control border border-rose-200 bg-rose-50 px-4 py-2.5 text-small text-rose-900">{t("error")}</p> : null}
      <ul className="mt-3 grid gap-2">
        {links.map((link) => {
          const status = inviteLinkStatus(link, now);
          const by = memberNames[link.createdBy] ?? t("formerMember");
          const joined = link.claimedBy ? memberNames[link.claimedBy] : undefined;
          const text =
            status === "open"
              ? t("open", { date: day(link.expiresAt), name: by })
              : status === "claimed"
                ? joined
                  ? t("joined", { name: joined })
                  : t("claimed", { date: day(link.claimedAt ?? link.createdAt) })
                : t(status, { date: day(status === "revoked" ? (link.revokedAt ?? link.createdAt) : link.expiresAt) });
          return (
            <li key={link.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control border border-line px-3 py-2.5">
              <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${status === "open" ? "bg-violet-600" : status === "claimed" ? "bg-emerald-600" : "bg-slate-300"}`} />
              <span className="min-w-0 flex-1 basis-48 text-body leading-6 text-ink-soft">{text}</span>
              {status === "open" ? (
                <form action={revokeFounderTeamInviteLinkAction}>
                  <input type="hidden" name="linkId" value={link.id} />
                  <input type="hidden" name="teamId" value={teamId} />
                  <SubmitButton label={t("revoke")} pendingLabel="…" className="inline-flex min-h-10 items-center rounded-control border border-line bg-surface px-3 text-small font-semibold text-ink-soft hover:bg-page" />
                </form>
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-small leading-5 text-muted">{t("note")}</p>
    </section>
  );
}
