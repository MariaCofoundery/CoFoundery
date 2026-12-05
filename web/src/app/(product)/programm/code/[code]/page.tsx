import Link from "next/link";
import { ProgramViewsNotice } from "@/features/advisor/ProgramViewsNotice";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { createTeamForProgramCodeAction, startTeamProgramByCodeAction } from "@/features/advisor/teamProgramActions";
import { ProgramBrandHeader } from "@/features/advisor/ProgramBrandHeader";
import { accentStyles } from "@/features/advisor/programAccent";
import { getMyTeamPrograms, getProgramBrandingForCode, getProgramEntrySteps, getTeamProgramCodeOptions, getTeamProgramCodeSummary } from "@/features/advisor/teamProgramData";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { SubmitButton } from "@/features/ui/SubmitButton";

/**
 * Mit einem Programmcode beitreten (02.12.2026): zuerst ein eigenes, neues Team mit Namen anlegen; wer schon Teams hat, kann
 * alternativ eines davon anmelden. Das Programm ist erst aktiv, wenn alle im Team zugestimmt haben.
 * Ein falscher, gesperrter oder abgelaufener Code sieht von aussen gleich aus.
 */
export default async function TeamProgramCodePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams?: Promise<{ fehler?: string }>;
}) {
  const { code } = await params;
  const t = await getTranslations("advisor.teamProgram");
  const locale = await getLocale();
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/programm/code/${code}`));

  const fehler = ((await searchParams) ?? {}).fehler;
  const supabase = await createClient();
  const validFormat = /^[A-HJ-NP-Z2-9]{8}$/.test(code);
  // Ankommen zaehlt als Konto fuer diesen Code (hoechstens fuenf je Team-Platz); ein falscher Code tut nichts.
  if (validFormat) await supabase.rpc("record_team_program_code_arrival", { p_code: code });
  const options = validFormat ? await getTeamProgramCodeOptions(supabase, code) : [];
  const branding = validFormat ? await getProgramBrandingForCode(supabase, code) : null;
  // Die Liste steht VOR jeder Zustimmung (Sicherheitsdurchsicht 01.12.2026) - auch auf dem Neues-Team-Weg, der ohne eigene Teams
  // aus der Zusammenfassung des Codes kommt.
  const summary = validFormat && options.length === 0 ? await getTeamProgramCodeSummary(supabase, code) : null;
  const notice = options[0]
    ? { views: options[0].views, orgName: options[0].orgName, endsAt: options[0].programEndsAt }
    : summary ? { views: summary.views, orgName: summary.orgName, endsAt: summary.programEndsAt } : null;
  // Pflicht und optional schon vor dem Beitritt (03.12.2026).
  const steps = notice ? await getProgramEntrySteps(supabase, { code }) : [];
  // Schon mit einem eigenen Team im Programm dieser Organisation? (Name der Organisation - mehr gibt die Liste nicht her.)
  const alreadyIn = notice ? (await getMyTeamPrograms(supabase).catch(() => [])).some((program) => program.orgName === notice.orgName) : false;
  const tPage = await getTranslations("advisor.programPage");
  const look = accentStyles(branding?.accent ?? null, branding?.accentB ?? null);
  // Der Kopf der Organisation traegt die Hauptueberschrift; ohne ihn tut es diese Seite.
  const Heading = branding ? "h2" : "h1";
  const buttonStyle = branding ? { background: look.button, color: look.buttonText } : undefined;
  const errorKey = fehler === "voll" || fehler === "ungueltig" || fehler === "schon" || fehler === "name" ? fehler : fehler ? "allgemein" : null;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      {branding ? (
        <div className="mb-6 overflow-hidden rounded-[32px] border border-slate-200 shadow-[0_30px_80px_-30px_rgba(60,40,180,0.35)]">
          <ProgramBrandHeader orgName={branding.orgName} slug={branding.slug} hasLogo={branding.hasLogo} look={look} eyebrow={tPage("eyebrow")} />
        </div>
      ) : null}
      <Heading className="text-2xl font-semibold tracking-tight text-slate-950">{notice ? t("inviteTitle", { org: notice.orgName }) : t("pageTitle")}</Heading>
      {errorKey ? <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800">{t(`joinError.${errorKey}`)}</p> : null}
      {!notice ? <p className="mt-4 text-sm leading-7 text-slate-700">{t("joinError.ungueltig")}</p> : <>
        {/* Die genaue Liste VOR der Zustimmung - fuer beide Wege darunter (Accelerator-Programm, 01.12.2026). */}
        <ProgramViewsNotice className="mt-4" views={notice.views} orgName={notice.orgName} endsAt={notice.endsAt} locale={locale} steps={steps} />

        {/* Probelauf 05.12.2026: Wer mit einem Team schon in diesem Programm ist und den Code noch einmal eingibt, landete wieder bei
            „Euer Team anlegen“. Jetzt steht zuerst, dass man schon dabei ist; ein weiteres Team geht weiter, aber eingeklappt. */}
        {alreadyIn ? (
          <div className="mt-5 grid gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-5" data-program-already-in>
            <p className="text-sm font-semibold text-emerald-900">{t("codeAlreadyInTitle", { org: notice.orgName })}</p>
            <p className="text-sm leading-6 text-emerald-900">{t("codeAlreadyInText")}</p>
            <Link href="/programm" className="brand-cta mt-1 inline-flex min-h-11 w-fit items-center rounded-xl px-5 text-sm font-semibold">{t("codeAlreadyInLink")}</Link>
          </div>
        ) : null}
        {/* Programmcode = jedes Team legt sich selbst an (02.12.2026): immer zuerst, auch wer schon Teams hat. */}
        <details className="group mt-5" open={!alreadyIn}>
        {alreadyIn ? <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">{t("codeAlreadyInAnother")}</summary> : <summary className="hidden" />}
        <form action={createTeamForProgramCodeAction} className="mt-2 grid gap-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-slate-950">{t("codeNewTitle")}</h2>
          <p className="text-sm leading-6 text-slate-700">{t("newTeamIntro")}</p>
          <input type="hidden" name="code" value={code} />
          <label>
            <span className="block text-sm font-semibold text-slate-900">{t("newTeamName")}</span>
            <input name="teamName" required maxLength={60} className="mt-1 min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm" />
            <span className="mt-1 block text-xs leading-5 text-slate-600">{t("newTeamNameLater")}</span>
          </label>
          <p className="text-xs leading-6 text-slate-600">{t("newTeamHint")}</p>
          <SubmitButton label={t("newTeamCreate")} pendingLabel={t("newTeamCreating")} style={buttonStyle} className={`${branding ? "" : "brand-cta "}inline-flex min-h-11 w-fit items-center rounded-xl px-5 text-sm font-semibold`} />
        </form>
        </details>

        {options.length > 0 ? (
          <section className="mt-6">
            <h2 className="text-base font-semibold text-slate-950">{t("codeExistingTitle")}</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">{t("codeExistingText")} {t("inviteText")}</p>
            <ul className="mt-3 grid gap-3">
              {options.map((option) => (
                <li key={option.teamId} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
                  <span className="font-semibold text-slate-900">
                    {option.teamName ?? t("unnamedTeam")}
                    <span className="ml-2 text-sm font-normal text-slate-500">{t("members", { count: option.memberCount })}</span>
                  </span>
                  <form action={startTeamProgramByCodeAction}>
                    <input type="hidden" name="code" value={code} />
                    <input type="hidden" name="teamId" value={option.teamId} />
                    <SubmitButton label={t("inviteJoin")} pendingLabel={t("joinPending")} className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50" />
                  </form>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </>}
    </main>
  );
}
