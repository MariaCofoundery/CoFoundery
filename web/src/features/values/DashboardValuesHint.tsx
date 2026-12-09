import Link from "next/link";
import { getTranslations } from "next-intl/server";

/**
 * Ein ruhiger Hinweis auf der Startseite (03.12.2026, Rueckmeldung Probelauf: das Wertemodul war „nur ueber Umwege“ zu finden): Wer in einem
 * Team ist und selbst noch keine Werte eingetragen hat, sieht hier den Weg dorthin - unabhaengig davon, ob ein Programm Werte als Schritt gewaehlt hat.
 * Keine Zahl, keine Frist; er verschwindet, sobald Werte gespeichert sind. Ob sie geteilt werden, regelt die Werte-Seite selbst.
 */
export async function DashboardValuesHint() {
  const t = await getTranslations("profile.values");
  return (
    <section aria-labelledby="dash-values-hint" className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#e4e2f0] bg-white p-5 shadow-[0_10px_25px_rgba(15,23,42,0.035)] sm:p-6" data-values-hint>
      <div className="min-w-0 flex-1 basis-72">
        <h2 id="dash-values-hint" className="text-lg font-semibold text-[#0b1f3a]">{t("hintTitle")}</h2>
        <p className="mt-1 text-sm leading-6 text-slate-700">{t("hintText")}</p>
      </div>
      <Link href="/me/profile/werte" className="inline-flex min-h-11 items-center rounded-xl bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] px-5 text-sm font-semibold text-white hover:opacity-90">
        {t("hintCta")}
      </Link>
    </section>
  );
}
