import Link from "next/link";
import { redirect } from "next/navigation";
import { createHash } from "crypto";
import { getLocale, getTranslations } from "next-intl/server";
import { ProgramViewsNotice } from "@/features/advisor/ProgramViewsNotice";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { joinTeamProgramInviteAction, startTeamProgramAction } from "@/features/advisor/teamProgramActions";
import { getProgramEntrySteps, getTeamProgramInvite, getTeamProgramInviteOptions } from "@/features/advisor/teamProgramData";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { SubmitButton } from "@/features/ui/SubmitButton";

/**
 * Teamlink der Organisation einloesen (02.12.2026). Der Link gilt fuer genau EIN Team: Die erste Person legt es an (Name aus
 * dem Link), alle weiteren treten diesem Team bei, hoechstens vier. Jede Person stimmt selbst der Liste zu, die sie hier VOR der
 * Zustimmung sieht. Wer schon ein Team hat, kann stattdessen sein bestehendes Team anmelden (der Link ist danach verbraucht).
 * Die Seite nennt keine Personen und keine anderen Teams des Programms.
 */
export default async function TeamProgramInvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams?: Promise<{ fehler?: string }>;
}) {
  const { token } = await params;
  const t = await getTranslations("advisor.teamProgram");
  // Dieselbe Liste und derselbe Hinweis wie auf /join: der Klick ist auch das Ja fuer das Team (Entscheidung 02.12.2026).
  const tJoin = await getTranslations("invite.join.choice");
  const locale = await getLocale();
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/programm/einladung/${token}`));

  const fehler = ((await searchParams) ?? {}).fehler;
  const errorKey = fehler === "voll" || fehler === "ungueltig" || fehler === "schon" || fehler === "name" ? fehler : fehler ? "allgemein" : null;
  const valid = /^[0-9a-f]{48}$/.test(token);
  const client = await createClient();
  const hash = createHash("sha256").update(token).digest("hex");
  const invite = valid ? await getTeamProgramInvite(client, hash) : null;
  // Eigene bestehende Teams nur, solange aus dem Link noch kein Team entstanden ist.
  const ownTeams = invite && !invite.teamFormed ? await getTeamProgramInviteOptions(client, hash) : [];
  const teamLabel = invite?.teamName ?? t("unnamedTeam");
  // Pflicht und optional schon vor dem Beitritt (03.12.2026).
  const steps = invite && !invite.isMember && !invite.teamFull ? await getProgramEntrySteps(client, { tokenHash: hash }) : [];

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-950">{invite ? t("inviteTitle", { org: invite.orgName }) : t("pageTitle")}</h1>
      {errorKey ? <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800">{t(`joinError.${errorKey}`)}</p> : null}

      {!invite ? (
        <p className="mt-4 text-sm leading-7 text-slate-700" data-invite-state="invalid">{t("inviteInvalid")}</p>
      ) : invite.isMember ? (
        <div className="mt-4 grid gap-3" data-invite-state="member">
          <p className="text-sm leading-7 text-slate-700">{t("linkMember")}</p>
          <Link href="/programm" className="brand-cta inline-flex min-h-11 w-fit items-center rounded-xl px-5 text-sm font-semibold">{t("toProgram")}</Link>
        </div>
      ) : invite.teamFull ? (
        <p className="mt-4 text-sm leading-7 text-slate-700" data-invite-state="full">{t("linkFull", { team: teamLabel })}</p>
      ) : (
        <>
          {/* Die genaue Liste VOR der Zustimmung (Accelerator-Programm, 01.12.2026). */}
          <ProgramViewsNotice className="mt-4" views={invite.views} orgName={invite.orgName} endsAt={invite.programEndsAt} locale={locale} steps={steps} />
          <form action={joinTeamProgramInviteAction} className="mt-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5" data-invite-state={invite.teamFormed ? "join" : "create"}>
            <input type="hidden" name="token" value={token} />
            <p className="text-sm leading-7 text-slate-700">
              {invite.teamFormed
                ? t("linkJoin", { team: teamLabel, count: invite.memberCount })
                : invite.teamName ? t("linkNewTeam", { team: invite.teamName, org: invite.orgName }) : t("linkNewTeamNoName")}
            </p>
            {!invite.teamFormed ? (
              <label>
                <span className="block text-sm font-semibold text-slate-900">{t("newTeamName")}</span>
                {/* Der Name der Organisation ist nur ein Vorschlag (03.12.2026): vorausgefuellt, aenderbar; leer geht nur mit Vorschlag. */}
                <input name="teamName" required={!invite.teamName} defaultValue={invite.teamName ?? ""} maxLength={60} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm" />
                <span className="mt-1 block text-xs leading-5 text-slate-600">
                  {invite.teamName ? `${t("newTeamNameSuggested", { org: invite.orgName })} ` : ""}
                  {t("newTeamNameLater")}
                </span>
              </label>
            ) : null}
            <div data-team-share-consent>
              <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-slate-500">{tJoin("listTitle")}</h2>
              <ul className="mt-2 divide-y divide-[#eceaf6] rounded-2xl border border-[#e4e2f0]">
                {(["workstyle", "capability", "strengths", "values"] as const).map((key) => (
                  <li key={key} className="px-4 py-2.5 text-sm text-slate-800">{tJoin(`items.${key}`)}</li>
                ))}
              </ul>
              <p className="mt-2 text-xs leading-5 text-slate-500">{tJoin("note")}</p>
            </div>
            <p className="text-xs leading-6 text-slate-600">{t("linkPrivacy")} {t("newTeamHint")}</p>
            <SubmitButton label={invite.teamFormed ? t("linkJoinButton") : t("newTeamCreate")} pendingLabel="…" className="brand-cta inline-flex min-h-11 w-fit items-center rounded-xl px-5 text-sm font-semibold" />
          </form>

          {ownTeams.length > 0 ? (
            <section className="mt-6">
              <h2 className="text-base font-semibold text-slate-950">{t("linkExistingTitle")}</h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">{t("linkExistingText")}</p>
              <ul className="mt-3 grid gap-3">
                {ownTeams.map((option) => (
                  <li key={option.teamId} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
                    <span className="font-semibold text-slate-900">
                      {option.teamName ?? t("unnamedTeam")}
                      <span className="ml-2 text-sm font-normal text-slate-500">{t("members", { count: option.memberCount })}</span>
                    </span>
                    <form action={startTeamProgramAction}>
                      <input type="hidden" name="token" value={token} />
                      <input type="hidden" name="teamId" value={option.teamId} />
                      <SubmitButton label={t("inviteJoin")} pendingLabel="…" className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50" />
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </main>
  );
}
