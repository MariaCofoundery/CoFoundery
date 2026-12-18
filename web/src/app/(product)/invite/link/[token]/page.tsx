import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { claimFounderTeamInviteLinkAction } from "@/features/teams/inviteLinks/inviteLinkActions";
import { INVITE_LINK_TOKEN, inviteLinkPath, parseInviteLinkPreview } from "@/features/teams/inviteLinks/inviteLinkModel";
import { button, notice } from "@/features/ui/design";
import { EntryFrame } from "@/features/ui/EntryFrame";
import { SubmitButton } from "@/features/ui/SubmitButton";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Einladung per Link (20270624120000): Wer den Link oeffnet, sieht zuerst, wer einlaedt - auch ohne Konto. Eingeloest wird nur auf
 * Klick (nie beim Aufruf: eine Link-Vorschau in WhatsApp oeffnet die Seite auch). Einloesen macht noch niemanden zum Mitglied:
 * Danach folgt der bestehende Beitrittsdialog mit der ausdruecklichen Wahl, was geteilt wird.
 */
export default async function InviteLinkPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ fehler?: string }> }) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  if (!INVITE_LINK_TOKEN.test(token)) notFound();
  const path = inviteLinkPath(token);
  const [t, client, { data: { user } }] = await Promise.all([getTranslations("invite.link"), createClient(), getRequestUser()]);
  const { data } = await client.rpc("get_founder_team_invite_link_preview", { p_token: token });
  const preview = parseInviteLinkPreview(data);
  if (preview.state === "claimed_by_me" && preview.invitationId) redirect(`/join/start?invitationId=${encodeURIComponent(preview.invitationId)}`);

  const who = preview.inviterName ?? t("someone");
  const card = (children: React.ReactNode) => <EntryFrame>{children}</EntryFrame>;

  if (preview.state !== "open") {
    const toTeam = (preview.state === "already_member" || preview.state === "own_link") && preview.teamId ? `/teams/${encodeURIComponent(preview.teamId)}` : null;
    return card(
      <>
        <h1 className="text-title font-bold text-balance text-ink">{t(`states.${preview.state}.title`)}</h1>
        <p className="mt-3 text-body text-muted">{t(`states.${preview.state}.text`, { name: who })}</p>
        <a href={toTeam ?? (user ? "/dashboard" : "/")} className={button("secondary", "md", "mt-7")}>
          {toTeam ? t("toTeam") : user ? t("toStart") : t("toHome")}
        </a>
      </>,
    );
  }

  return card(
    <>
      <h1 className="text-title font-bold text-balance break-words text-ink">
        {preview.teamName ? t("titleTeam", { name: who, team: preview.teamName }) : t("title", { name: who })}
      </h1>
      <p className="mt-3 text-body text-muted">{t("text")}</p>
      <ul className="mt-6 grid gap-3 border-t border-line pt-6 text-body text-ink-soft">
        {(["private", "decide", "once"] as const).map((key) => (
          <li key={key} className="flex gap-3">
            <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-glow" />
            {t(`points.${key}`)}
          </li>
        ))}
      </ul>
      {query.fehler ? <p role="alert" className={`mt-5 ${notice("alert")}`}>{t("error")}</p> : null}
      <div className="mt-7">
        {user ? (
          <form action={claimFounderTeamInviteLinkAction}>
            <input type="hidden" name="token" value={token} />
            <SubmitButton label={t("continue")} pendingLabel="…" className={button("primary", "md", "w-full")} />
          </form>
        ) : (
          <>
            <a href={`/login?next=${encodeURIComponent(path)}`} className={button("primary", "md", "w-full")}>
              {t("login")}
            </a>
            <p className="mt-3 text-small text-muted">{t("loginHint")}</p>
          </>
        )}
      </div>
    </>,
  );
}
