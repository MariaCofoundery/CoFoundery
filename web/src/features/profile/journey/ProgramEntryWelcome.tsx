"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import { completeProgramEntryAction } from "@/features/personalInvite/entryActions";

/**
 * Einfuehrung fuer Personen, die ueber einen Programmcode oder Teamlink kommen (02.12.2026): nur der Name, dann direkt zum Team. Dieselbe
 * Abschluss-Aktion wie die Kartenreise (Rolle Founder, Kern, "eingefuehrt"), nur ohne die Wahl zwischen den Bereichen und ohne
 * "Erinnere mich morgen" - wer eingeladen wurde, soll nicht vom Link weggeschickt werden. Nichts wird veroeffentlicht.
 *
 * Kodex (20.12.2026 mit Maria): Wer ihn noch nicht bestaetigt hat, sieht ihn hier kompakt unter dem Namen - Begruessung
 * zuerst, kein eigener Schritt davor. "kodex" ist die fertige Liste von der Seite (Server), sonst null.
 *
 * Marias Brief (25.12.2026 mit Maria): Auch hier steht der Briefanfang, zwischen Name und Kodex - die Begruessung des
 * Programms bleibt oben. "letter" kommt fertig von der Seite (Server-Baustein), wie der Kodex.
 */
function Submit({ label, pending }: { label: string; pending: string }) {
  const status = useFormStatus();
  return (
    <button type="submit" disabled={status.pending} className="brand-cta inline-flex min-h-12 w-full items-center justify-center rounded-2xl px-6 text-base font-semibold disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2">
      {status.pending ? pending : label}
    </button>
  );
}

export function ProgramEntryWelcome({
  initialName,
  next,
  orgName,
  error,
  kodex,
  letter = null,
  termsVersion = null,
}: {
  initialName: string;
  next: string;
  orgName: string | null;
  error: string | null;
  kodex: ReactNode | null;
  /** Marias Briefanfang (WelcomeLetterOpening), von der Seite gerendert. */
  letter?: ReactNode | null;
  /** Geltende Fassung der Nutzungsbedingungen, wenn noch nicht zugestimmt (20270706120000) - der Knopf gilt dann auch dafuer. */
  termsVersion?: number | null;
}) {
  const t = useTranslations("profile.journey.programEntry");
  const tTerms = useTranslations("common.termsConsent");
  const [name, setName] = useState(initialName);
  // Align macht zur Founderin; "later" ist bewusst nicht dabei.
  const payload = JSON.stringify({ areas: ["align"], name: name.trim(), foci: [], expertise: [], where: "", alignPlan: "later", start: "align" });
  return (
    <form action={completeProgramEntryAction} className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_20px_50px_-24px_rgba(60,40,180,0.35)] sm:p-8" data-program-entry-welcome>
      <input type="hidden" name="payload" value={payload} />
      <input type="hidden" name="next" value={next} />
      {kodex ? <input type="hidden" name="kodex" value="1" /> : null}
      {termsVersion ? <input type="hidden" name="termsVersion" value={termsVersion} /> : null}
      <h1 className="text-3xl font-semibold leading-tight text-slate-950">{t("title")}</h1>
      <p className="mt-3 text-base leading-7 text-slate-700">{orgName ? t("withOrg", { org: orgName }) : t("withoutOrg")}</p>
      <p className="mt-2 text-base leading-7 text-slate-700">{t("text")}</p>
      {error ? <p role="alert" className="mt-4 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">{t(error === "kodex" ? "kodexError" : "error")}</p> : null}
      <label className="mt-6 block">
        <span className="block text-sm font-semibold text-slate-900">{t("name")}</span>
        <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} autoComplete="name" autoFocus className="mt-1 min-h-12 w-full rounded-2xl border border-slate-300 bg-white px-4 text-base text-slate-950 focus:border-violet-500 focus:outline-none focus:ring-4 focus:ring-violet-100" />
        <span className="mt-1 block text-xs text-slate-500">{t("nameHint")}</span>
      </label>
      {letter ? <div className="mt-7 border-t border-slate-200 pt-6" data-program-entry-letter>{letter}</div> : null}
      {kodex ? (
        <section className="mt-7 border-t border-slate-200 pt-6" aria-labelledby="program-entry-kodex">
          <h2 id="program-entry-kodex" className="text-lg font-semibold text-slate-950">{t("kodexTitle")}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">{t("kodexText")}</p>
          <div className="mt-3">{kodex}</div>
          <a href="/kodex" target="_blank" rel="noopener" className="mt-2 inline-block text-sm font-medium text-violet-700 underline underline-offset-2">{t("kodexFull")}</a>
        </section>
      ) : null}
      {termsVersion ? (
        <p className="mt-5 text-sm leading-6 text-slate-600" data-program-entry-terms>
          {tTerms.rich("entryLine", {
            link: (chunks) => (
              <a href="/nutzungsbedingungen" target="_blank" rel="noopener" className="font-medium text-violet-700 underline underline-offset-2">
                {chunks}
              </a>
            ),
          })}
        </p>
      ) : null}
      <div className={termsVersion ? "mt-3" : "mt-6"}><Submit label={kodex ? t("buttonWithKodex") : t("button")} pending={t("pending")} /></div>
      <p className="mt-4 text-center text-xs leading-5 text-slate-600">{t("privacy")}</p>
    </form>
  );
}
