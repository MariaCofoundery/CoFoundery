import { getTranslations } from "next-intl/server";
import { replyProgramSetupHintAction, resolveProgramSetupHintAction } from "@/features/teams/programSetupHintsActions";
import type { SetupHint } from "@/features/teams/programSetupHintsData";
import { SubmitButton } from "@/features/ui/SubmitButton";
import { UserText } from "@/features/ui/UserText";

/**
 * Ein Hinweis der Begleitung zum Founder Setup mit Antworten (02.12.2026). Dieselbe Darstellung fuer Team und Begleitung: klar als
 * "Hinweis von [Programm]" gekennzeichnet, keine Bewertung; beide Seiten koennen antworten und ihn als erledigt markieren.
 */
export async function SetupHintThread({ hint, back, locale }: { hint: SetupHint; back: string; locale: string }) {
  const t = await getTranslations("teams.programHints");
  const fmt = (iso: string) => (iso ? new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "medium", timeZone: "Europe/Berlin" }).format(new Date(iso)) : "");
  return (
    <article className={`rounded-2xl border-l-4 px-4 py-3 ${hint.resolved ? "border-slate-300 bg-slate-50" : "border-amber-500 bg-amber-50"}`} data-setup-hint={hint.hintId} data-resolved={hint.resolved ? "yes" : "no"}>
      <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-900">
        {t("hintFrom", { org: hint.orgName })}{hint.author ? ` · ${hint.author}` : ""} · {fmt(hint.createdAt)}
        {hint.resolved ? <span className="rounded-full bg-white px-2 py-[1px] text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">{t("resolvedBadge")}</span> : null}
      </p>
      <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-900"><UserText text={hint.body} /></p>
      {hint.replies.length > 0 ? (
        <ul className="mt-2 grid gap-1.5 border-t border-amber-200/70 pt-2">
          {hint.replies.map((r) => (
            <li key={r.replyId} className="text-sm leading-6 text-slate-800">
              <span className="text-xs font-semibold text-slate-600">{r.author || "—"}{r.fromTeam ? ` · ${t("fromTeam")}` : ""} · {fmt(r.createdAt)}</span>
              <span className="block whitespace-pre-wrap"><UserText text={r.body} /></span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-2 flex flex-wrap items-start gap-2">
        <form action={replyProgramSetupHintAction} className="flex min-w-0 flex-1 flex-wrap items-start gap-2">
          <input type="hidden" name="hintId" value={hint.hintId} />
          <input type="hidden" name="back" value={back} />
          <textarea name="body" required maxLength={2000} rows={1} placeholder={t("replyPlaceholder")} aria-label={t("replyPlaceholder")} className="min-h-10 min-w-[12rem] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
          <SubmitButton label={t("sendReply")} pendingLabel="…" className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50" />
        </form>
        <form action={resolveProgramSetupHintAction}>
          <input type="hidden" name="hintId" value={hint.hintId} />
          <input type="hidden" name="back" value={back} />
          <input type="hidden" name="resolved" value={hint.resolved ? "no" : "yes"} />
          <SubmitButton label={hint.resolved ? t("reopen") : t("done")} pendingLabel="…" className="inline-flex min-h-10 items-center rounded-xl px-3 text-sm font-medium text-slate-600 underline-offset-4 hover:underline" />
        </form>
      </div>
    </article>
  );
}
