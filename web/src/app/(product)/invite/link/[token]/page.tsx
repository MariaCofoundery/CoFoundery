import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { claimFounderTeamInviteLinkAction } from "@/features/teams/inviteLinks/inviteLinkActions";
import { INVITE_LINK_TOKEN, inviteLinkPath, parseInviteLinkPreview } from "@/features/teams/inviteLinks/inviteLinkModel";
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
  const card = (children: React.ReactNode) => (
    <main className="mx-auto w-full max-w-xl px-5 py-12 sm:py-16">
      <section className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-[0_16px_40px_rgba(15,23,42,.05)] sm:p-8">{children}</section>
    </main>
  );

  if (preview.state !== "open") {
    const toTeam = (preview.state === "already_member" || preview.state === "own_link") && preview.teamId ? `/teams/${encodeURIComponent(preview.teamId)}` : null;
    return card(
      <>
        <h1 className="font-brand text-[28px] font-semibold leading-tight text-slate-950">{t(`states.${preview.state}.title`)}</h1>
        <p className="mt-3 text-[15px] leading-7 text-slate-700">{t(`states.${preview.state}.text`, { name: who })}</p>
        <a href={toTeam ?? (user ? "/dashboard" : "/")} className="mt-6 inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50">
          {toTeam ? t("toTeam") : user ? t("toStart") : t("toHome")}
        </a>
      </>,
    );
  }

  return card(
    <>
      <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-violet-800">{t("eyebrow")}</p>
      <h1 className="font-brand mt-2 text-[28px] font-semibold leading-tight text-slate-950 break-words">
        {preview.teamName ? t("titleTeam", { name: who, team: preview.teamName }) : t("title", { name: who })}
      </h1>
      <p className="mt-3 text-[15px] leading-7 text-slate-700">{t("text")}</p>
      <ul className="mt-4 grid gap-2 text-[14.5px] leading-6 text-slate-700">
        <li className="flex gap-2"><span aria-hidden="true" className="text-violet-700">✓</span>{t("points.private")}</li>
        <li className="flex gap-2"><span aria-hidden="true" className="text-violet-700">✓</span>{t("points.decide")}</li>
        <li className="flex gap-2"><span aria-hidden="true" className="text-violet-700">✓</span>{t("points.once")}</li>
      </ul>
      {query.fehler ? <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-900">{t("error")}</p> : null}
      <div className="mt-6">
        {user ? (
          <form action={claimFounderTeamInviteLinkAction}>
            <input type="hidden" name="token" value={token} />
            <SubmitButton label={t("continue")} pendingLabel="…" className="brand-cta inline-flex min-h-12 w-full items-center justify-center rounded-xl px-5 text-[15px] font-semibold sm:w-auto" />
          </form>
        ) : (
          <>
            <a href={`/login?next=${encodeURIComponent(path)}`} className="brand-cta inline-flex min-h-12 w-full items-center justify-center rounded-xl px-5 text-[15px] font-semibold sm:w-auto">
              {t("login")}
            </a>
            <p className="mt-3 text-[13.5px] leading-6 text-slate-600">{t("loginHint")}</p>
          </>
        )}
      </div>
    </>,
  );
}
