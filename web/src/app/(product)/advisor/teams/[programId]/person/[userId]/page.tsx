import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ProgramTeamHeader } from "@/features/advisor/ProgramTeamHeader";
import { getAdvisorPersonView } from "@/features/advisor/personViewData";
import { getProgramChecklist, getProgramMeta, getProgramPersonBackground, getProgramPersonStrengths, getProgramPersonValues, getProgramPersonVenture } from "@/features/advisor/programTeamsData";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { betaCardBlocks } from "@/features/modules/ventureBeta/cardBlocks";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { getProductWorkstyle } from "@/features/reporting/workstyle/data";
import { IndividualWorkstyle } from "@/features/reporting/workstyle/IndividualWorkstyle";
import { shortNameFor } from "@/features/reporting/workstyle/reportCopyV5Other";
import { valueName, type ValueKey } from "@/features/values/valuesModel";
import { getRequestLocale } from "@/i18n/getLocale";
import { EcProgramView } from "@/features/reporting/emotional/EcProgramView";
import { getProgramPersonEmotional } from "@/features/reporting/emotional/programData";
import type { AppLocale } from "@/i18n/config";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

const CARD = "min-w-0 rounded-3xl border border-[#e4e2f0] bg-white p-5 sm:p-6";
const H = "text-lg font-semibold text-[#0b1f3a]";
const CHIP = "rounded-full bg-[#f3f1fb] px-3 py-1.5 text-sm text-slate-700";

/**
 * "Das bist du" einer Person, wie das Programm sie sieht (Accelerator-Programm, 01.12.2026): nur die Bereiche auf der Liste des Programms
 * und nur, was die Person abgegeben hat. Jeder Abschnitt kommt aus einer Lesefunktion, die selbst prüft (Zustimmung aller, Liste,
 * Programmende) - diese Seite entscheidet nichts. Nur lesen.
 */
export default async function ProgramPersonPage({ params }: { params: Promise<{ programId: string; userId: string }> }) {
  const { programId, userId } = await params;
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/advisor/teams/${programId}/person/${userId}`));
  if (userId === user.id) redirect("/me/profile");
  const client = await createClient();
  const [meta, checklist] = await Promise.all([getProgramMeta(client, programId), getProgramChecklist(client, programId)]);
  const person = checklist?.members.find((m) => m.personId === userId);
  if (!meta || !checklist || !checklist.active || !person) notFound();

  const [t, tCap, tDir, tVal, tBeta, tEc, locale] = await Promise.all([
    getTranslations("advisor.programTeams"),
    getTranslations("capability"),
    getTranslations("direction.statements.facets"),
    getTranslations("profile.values"),
    getTranslations("ventureBeta"),
    getTranslations("emotional.report.program"),
    getRequestLocale(),
  ]);
  const has = (view: string) => meta.views.includes(view as never);
  // Fähigkeiten und Antrieb über die bestehenden Leser (sie prüfen die Liste); Hintergrund und Stärken über eigene, engere Leser.
  const [view, workstyle, values, venture, background, strengths, emotional] = await Promise.all([
    getAdvisorPersonView(client, userId),
    has("work") ? getProductWorkstyle(client, userId) : Promise.resolve(null),
    has("values") ? getProgramPersonValues(client, userId) : Promise.resolve(null),
    has("venture") ? getProgramPersonVenture(client, userId, meta.teamId) : Promise.resolve(null),
    has("background") ? getProgramPersonBackground(client, userId) : Promise.resolve(null),
    has("strengths") ? getProgramPersonStrengths(client, userId) : Promise.resolve(null),
    // Emotionale Kompetenzen (seit 02.12.2026, Beta): nur ueber die eigene Lesefunktion, nur die sechs teilbaren Bereiche.
    has("emotional") ? getProgramPersonEmotional(client, userId) : Promise.resolve(null),
  ]);
  const ventureBlocks = venture
    ? betaCardBlocks(
        venture.answers.map((a) => ({ block_id: a.item_key, value: a.value, missing_code: a.missing_reason })),
        (key, vals) => (tBeta as unknown as (k: string, v?: Record<string, string>) => string)(key, vals),
        locale as AppLocale,
      )
    : [];
  const date = meta.accessEndsAt ? new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "long", timeZone: "Europe/Berlin" }).format(new Date(meta.accessEndsAt)) : "—";
  const name = person.name || "—";
  const none = <p className="mt-2 text-sm text-slate-500">{t("person.nothing")}</p>;

  return (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <ProgramTeamHeader meta={meta} active="people" names={checklist.members.map((m) => m.name)} locale={locale} />
        <Link href={`/advisor/teams/${programId}/personen`} className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-slate-600 underline-offset-4 hover:underline">
          {t("person.back", { team: meta.teamName ?? "" })}
        </Link>
        <h2 className="text-2xl font-semibold tracking-tight text-[#0b1f3a]">{t("person.title", { name })}</h2>
        <p className="mt-1 text-sm text-slate-600">{t("person.banner", { date })}</p>
        <p className="mt-3 text-xs text-slate-500">{t("person.source")}</p>

        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {has("capability") ? (
            <section className={CARD} aria-labelledby="pp-cap">
              <h2 id="pp-cap" className={H}>{t("person.capability")}</h2>
              {view.capability && view.capability.length > 0 ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {view.capability.map((c) => (
                    <li key={c.areaId} className={CHIP}>
                      {tCap(`areaLabels.${c.areaId}`)}
                      {c.ownershipWish === "own" ? ` · ${t("person.ownsLabel")}` : ""}
                    </li>
                  ))}
                </ul>
              ) : none}
            </section>
          ) : null}

          {has("strengths") ? (
            <section className={CARD} aria-labelledby="pp-str">
              <h2 id="pp-str" className={H}>{t("person.strengths")}</h2>
              {strengths && strengths.length > 0 ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {strengths.slice(0, 10).map((s, index) => <li key={index} className={CHIP}>{s.label ?? s.statement}</li>)}
                </ul>
              ) : none}
            </section>
          ) : null}

          {has("direction") ? (
            <section className={CARD} aria-labelledby="pp-dir">
              <h2 id="pp-dir" className={H}>{t("person.direction")}</h2>
              {view.direction && view.direction.length > 0 ? (
                <ul className="mt-3 grid gap-2 text-sm leading-6 text-slate-700">
                  {view.direction.map((d) => (
                    <li key={`${d.facet}-${d.statement}`}><span className="block text-xs text-slate-500">{tDir(d.facet)}</span>{d.statement}</li>
                  ))}
                </ul>
              ) : none}
            </section>
          ) : null}

          {has("values") ? (
            <section className={CARD} aria-labelledby="pp-val">
              <h2 id="pp-val" className={H}>{t("person.values")}</h2>
              {values && values.length > 0 ? (
                <ol className="mt-3 grid gap-2 text-sm text-slate-700">
                  {values.map((v) => (
                    <li key={v.slot}>
                      <b className="text-slate-900">{valueName({ key: v.value_key as ValueKey | "custom", label: v.label }, (k: ValueKey) => tVal(`names.${k}`))}</b>
                      {v.meaning ? <span className="block text-slate-600">{v.meaning}</span> : null}
                    </li>
                  ))}
                </ol>
              ) : none}
            </section>
          ) : null}

          {has("background") ? (
            <section className={CARD} aria-labelledby="pp-bg">
              <h2 id="pp-bg" className={H}>{t("person.background")}</h2>
              {background && (background.location_region || background.industries.length > 0 || background.expertise.length > 0) ? (
                <p className="mt-3 text-sm leading-6 text-slate-700">{[background.location_region, background.industries.join(", "), background.expertise.join(", ")].filter(Boolean).join(" · ")}</p>
              ) : none}
            </section>
          ) : null}
        </div>

        {has("work") ? (
          <section className="mt-8" aria-label={t("person.work")}>
            <h2 className="sr-only">{t("person.work")}</h2>
            {workstyle ? <IndividualWorkstyle locale={locale} profile={workstyle} name={name} shortName={shortNameFor(name, checklist.members.map((m) => m.name))} perspective="other" /> : none}
          </section>
        ) : null}

        {has("emotional") ? (
          <section className="mt-8" aria-labelledby="pp-emotional">
            <h2 id="pp-emotional" className="text-xl font-semibold text-[#0b1f3a]">{tEc("title")}</h2>
            <div className="mt-3">{emotional ? <EcProgramView data={emotional} name={name} locale={locale} /> : none}</div>
          </section>
        ) : null}

        {has("venture") ? (
          <section className="mt-8" aria-labelledby="pp-venture">
            <h2 id="pp-venture" className="text-xl font-semibold text-[#0b1f3a]">{t("person.venture")}</h2>
            <p className="mt-1 text-sm text-slate-500">{t("person.ventureNote")}</p>
            {ventureBlocks.length > 0 ? (
              <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {ventureBlocks.map((block) => (
                  <article key={block.key} className={CARD}>
                    <h3 className="text-sm font-semibold text-rose-700">{block.title}</h3>
                    <div className="mt-2 grid gap-2 text-sm leading-6 text-slate-700">{block.lines.map((line) => <p key={line}>{line}</p>)}</div>
                  </article>
                ))}
              </div>
            ) : none}
          </section>
        ) : null}
      </main>
    </>
  );
}
