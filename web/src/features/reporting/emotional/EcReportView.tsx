import { EcBetaNote } from "@/features/instruments/emotional/EcBetaNote";
import Link from "next/link";
import { Fragment } from "react";
import { getTranslations } from "next-intl/server";
import "@/features/reporting/emotional/ec-report.css";
import { deleteEmotionalCompetenceAction, withdrawEmotionalCompetenceStrainAction } from "@/features/instruments/emotional/actions";
import { EC_FLOW_HREF } from "@/features/instruments/emotional/current";
import type { EcState } from "@/features/instruments/emotional/data";
import { EC_MANIFEST, ecItem, type EcLocale, type EcScenarioOption } from "@/features/instruments/emotional/registry";
import { PrintReportButton } from "@/features/reporting/PrintReportButton";
import { EcArc, arcDotTop, familyColor } from "@/features/reporting/emotional/EcVisuals";
import { EcGlanceList } from "@/features/reporting/emotional/EcGlance";
import { EC_FAMILIES, EC_FAMILY_COLOR, type EcFamily } from "@/features/reporting/emotional/families";
import { EC_TAKEAWAY_TOPIC, buildEcReport, type EcAreaReport, type EcFrequency, type EcReportModel } from "@/features/reporting/emotional/model";

/**
 * Ergebnis „Emotionale Kompetenzen“ fuer die Person selbst (Textkatalog abgenommen am 02.12.2026).
 * Jeder Satz kommt ueber einen Schluessel aus dem Modell (model.ts) und steht in messages/<locale>/emotional.json.
 * Beschreibt, urteilt nicht: keine Zahl, keine Stufe, keine Ampel. Block 8 nur hier, loeschbar; der Durchgang ebenso.
 */
type T = Awaited<ReturnType<typeof getTranslations>>;

export async function EcReportView({ state, locale, teamId, sharedWithTeam = false }: { state: EcState; locale: EcLocale; teamId: string | null; sharedWithTeam?: boolean }) {
  const [t, tBeta] = await Promise.all([getTranslations("emotional.report"), getTranslations("emotional.beta")]);
  const result = state.submitted;
  const back = <p className="ec-no-print ec-back"><Link href="/me/profile">{t("back")}</Link></p>;

  if (!result) {
    const started = Boolean(state.current && !state.current.submitted_at && state.current.answers.length > 0);
    return <main className="ec-report">
      {back}
      <h1 className="ec-title">{t("title")}</h1>
      <div className="ec-card" data-ec-report-empty>
        <p>{started ? t("inProgress") : t("empty")}</p>
        <Link href={EC_FLOW_HREF} className="ec-button">{started ? t("inProgressCta") : t("emptyCta")}</Link>
      </div>
    </main>;
  }

  const m = buildEcReport(result.answers, result.strain_decision === "consented" ? result.strain_answers : null);
  const names = Object.fromEntries(EC_FAMILIES.map(f => [f, t(`families.${f}.name`)])) as Record<EcFamily, string>;
  const retakeRunning = Boolean(state.current && state.current.run_id !== result.run_id && !state.current.submitted_at);

  return <main className="ec-report" data-ec-report>
    {back}
    <header>
      <EcBetaNote badge={tBeta("badge")} text={tBeta("text")} className="ec-no-print mb-4" />
      <p className="ec-eyebrow">{t("eyebrow")}</p>
      <h1 className="ec-title">{t("lead")}</h1>
      {/* Auf einen Blick (03.12.2026): ein Satz je Bereich aus allen Antworten; die Kurzfassung der Vorgehensweisen steht bei den sieben Wegen. */}
      <div className="ec-head">
        {m.glance.length > 0 ? (
          <div>
            <h2 className="ec-glance-title">{t("glance.title")}</h2>
            <EcGlanceList t={t} rows={m.glance} />
          </div>
        ) : (
          <p className="ec-summary" data-ec-summary>{summaryText(t, m)}</p>
        )}
        <p className="ec-notice">{t("notice")}</p>
      </div>
    </header>
    {retakeRunning && <p className="ec-note ec-no-print">{t("retakeRunning")} <Link href={EC_FLOW_HREF}>{t("inProgressCta")}</Link></p>}

    {!m.enough ? <p className="ec-card">{t("notEnough")}</p> : <>
      <section className="ec-block" aria-labelledby="ec-arc-title" data-ec-arc>
        <h2 id="ec-arc-title">{t("arc.title")}</h2>
        <p className="ec-muted">{t("arc.intro")}</p>
        <div className="ec-arc-wrap">
          <EcArc tops={m.stations.map(s => s.top)} />
          {m.stations.map((s, i) => <span key={s.station} className="ec-arc-dot" style={{ left: `${12.5 + i * 25}%`, top: arcDotTop(i), borderColor: familyColor(s.top) }} aria-hidden="true" />)}
          {/* Die Nummer unter jedem Punkt verbindet den Bogen mit den Stationen darunter - auch auf dem Handy, wo die Stationen umbrechen. */}
          {m.stations.map((s, i) => <span key={`n${s.station}`} className="ec-arc-num" style={{ left: `${12.5 + i * 25}%` }} aria-hidden="true">{s.station}</span>)}
          <span className="ec-arc-peak" aria-hidden="true">{t("arc.peak")}</span>
        </div>
        <ol className="ec-stations">
          {m.stations.map(s => <li key={s.station} style={{ borderTopColor: familyColor(s.top) }} data-ec-station={s.station} data-top={s.top}>
            <span className="ec-station-name">{s.station} · {t(`arc.stations.${s.station}.name`)}</span>
            <span className="ec-station-line">{t(`arc.stations.${s.station}.line`)}</span>
            <b style={{ color: familyColor(s.top) }}>{s.top === "mixed" ? t("arc.mixedName") : names[s.top]}</b>
            <span>{t(`arc.sentences.${s.station}.${s.top}`)}</span>
          </li>)}
        </ol>
        {m.callout && <p className="ec-callout" data-ec-callout={m.callout}>{t(`arc.callouts.${m.callout}`)}</p>}
      </section>

      {/* Deine sieben Wege (03.12.2026, statt der Landkarte mit zwei Achsen): drei Spalten, die Farben aus dem Bogen. */}
      <section className="ec-block" aria-labelledby="ec-ways-title" data-ec-ways>
        <h2 id="ec-ways-title">{t("ways.title")}</h2>
        <p className="ec-ways-intro" data-ec-summary>{summaryText(t, m)}</p>
        <div className="ec-ways">
          {(["oft", "manchmal", "selten"] as const).map(state => {
            const list = EC_FAMILIES.filter(f => m.families[f] === state);
            return <div key={state} className="ec-ways-col" data-state={state}>
              <h3>{t(`map.state.${state}`)}</h3>
              {list.length === 0 ? <p className="ec-muted">–</p> : <ul>
                {list.map(f => <li key={f} data-ec-family={f} data-state={state} style={{ borderLeftColor: EC_FAMILY_COLOR[f] }}>
                  <p className="ec-ways-head"><i className="ec-ways-dot" style={{ background: EC_FAMILY_COLOR[f] }} aria-hidden="true" /><b>{names[f]}</b></p>
                  {state === "oft" ? <>
                    <p>{t(`families.${f}.short`)}</p>
                    <p className="ec-muted"><b>{t("map.strength")}:</b> {t(`families.${f}.strength`)} <b>{t("map.limit")}:</b> {t(`families.${f}.limit`)}</p>
                  </> : null}
                </li>)}
              </ul>}
            </div>;
          })}
        </div>
        <p className="ec-muted ec-ways-explain">{t("ways.explain")}</p>
      </section>
    </>}

    <section className="ec-block-plain" aria-labelledby="ec-areas-title">
      <h2 id="ec-areas-title">{t("labels.areasTitle")}</h2>
      <div className="ec-areas">
        {m.areas.map(area => <AreaCard key={area.area} area={area} t={t} locale={locale} summaryAvoided={m.summary.avoided} />)}
      </div>
    </section>

    {m.secondLooks.length > 0 && <section className="ec-block-plain" data-ec-second>
      <h2>{t("second.title")}</h2>
      <p className="ec-muted">{t("second.intro")}</p>
      <div className="ec-second">
        {m.secondLooks.map(look => <p key={look.id} data-ec-look={look.id}>{t(look.variant ? `second.${look.id}.${look.variant}` : `second.${look.id}`)}</p>)}
      </div>
    </section>}

    {m.strain ? <section className="ec-strain" data-ec-strain>
      <h2>{t("strain.title")}</h2>
      <p className="ec-muted">{t("strain.note")}</p>
      <Frequencies rows={m.strain} t={t} locale={locale} format="recent5" />
      <p className="ec-muted ec-gap">{t("strain.help")}</p>
      <form action={withdrawEmotionalCompetenceStrainAction} className="ec-no-print">
        <input type="hidden" name="runId" value={result.run_id} />
        <button className="ec-link">{t("strain.withdraw")}</button>
      </form>
    </section> : result.strain_decision === "declined" && <p className="ec-muted">{t("strain.declined")}</p>}

    <section className="ec-block-plain" data-ec-takeaways>
      <h2>{t("takeaways.title")}</h2>
      <div className="ec-takeaways">
        {m.takeaways.map(id => {
          const topic = EC_TAKEAWAY_TOPIC[id], label = t("takeaways.topicLink", { topic: t(`takeaways.topics.${topic}`) });
          return <div key={id} data-ec-takeaway={id}>
            <b>{t(`takeaways.${id}.title`)}</b>
            <p>{t(`takeaways.${id}.text`)}</p>
            {teamId ? <Link href={`/teams/${encodeURIComponent(teamId)}/setup/${topic}`}>{label}</Link> : <span className="ec-muted">{label}</span>}
          </div>;
        })}
      </div>
    </section>

    <footer className="ec-foot">
      <p className="ec-muted">{sharedWithTeam ? t("team.privateShared") : t("private")}</p>
      <div className="ec-no-print ec-actions">
        <PrintReportButton label={t("print")} />
        {teamId && <Link href={`/teams/${encodeURIComponent(teamId)}/emotionale-kompetenzen`} className="ec-link">{t("team.toTeam")}</Link>}
        {!retakeRunning && <Link href={EC_FLOW_HREF} className="ec-link">{t("retake")}</Link>}
        <details>
          <summary className="ec-link">{t("delete")}</summary>
          <form action={deleteEmotionalCompetenceAction} className="ec-card">
            <p>{t("deleteConfirm")}</p>
            <input type="hidden" name="runId" value={result.run_id} />
            <button className="ec-button">{t("deleteYes")}</button>
          </form>
        </details>
      </div>
    </footer>
  </main>;
}

function summaryText(t: T, m: EcReportModel) {
  if (!m.summary.first) return [t("summary.mixed"), m.summary.avoided ? t(`summary.avoided.${m.summary.avoided}`) : null].filter(Boolean).join(" ");
  return [
    t(`summary.first.${m.summary.first}`),
    m.summary.second ? t(`summary.second.${m.summary.second}`) : null,
    m.summary.avoided ? t(`summary.avoided.${m.summary.avoided}`) : null,
  ].filter(Boolean).join(" ");
}

function AreaCard({ area, t, locale, summaryAvoided }: { area: EcAreaReport; t: T; locale: EcLocale; summaryAvoided: EcFamily | null }) {
  const color = area.top && area.top in EC_FAMILY_COLOR ? EC_FAMILY_COLOR[area.top as EcFamily] : "#7c3aed";
  const key = `areas.${area.area}`;
  const thinkTry = (thinkKey: string, tryKey: string) => <div className="ec-think">
    <div><span>{t("labels.think")}</span>{t(thinkKey)}</div>
    <div><span>{t("labels.try")}</span>{t(tryKey)}</div>
  </div>;
  return <article className="ec-area" style={{ borderTopColor: color }} data-ec-area={area.area} data-top={area.top ?? ""}>
    <h3>{t(`${key}.title`)}</h3>
    <p className="ec-why">{t(`${key}.why`)}</p>
    {!area.enough ? <p className="ec-muted">{t("notEnough")}</p> : <>
      {area.top && area.area !== "UNS" && area.area !== "VER" && <p className="ec-how">
        {t(`${key}.how.${area.top}`)}
        {area.avoided && area.avoided !== summaryAvoided ? ` ${t(`summary.avoided.${area.avoided}`)}` : ""}
      </p>}
      {area.example && <Example example={area.example} t={t} locale={locale} />}
      {area.facets && <div className="ec-facets">
        {(["reappraisal", "suppression"] as const).map(facet => <div key={facet} data-ec-facet={facet} data-state={area.facets![facet]}>
          <h4>{t(`${key}.facets.${facet}.title`)}</h4>
          <p>{t(`${key}.facets.${facet}.${area.facets![facet]}`)}</p>
          <Statements rows={area.statements.filter(s => (facet === "reappraisal" ? ["REG-01", "REG-02"] : ["REG-03", "REG-04"]).includes(s.key))} locale={locale} />
        </div>)}
        <p className="ec-muted">{t(`${key}.facets.note`)}</p>
      </div>}
      {area.area === "REF" && <div className="ec-two">
        {area.statements.some(s => s.agrees) && <div><h4>{t("labels.agrees")}</h4><ul className="ec-list">{area.statements.filter(s => s.agrees).map(s => <li key={s.key}>{ecItem(s.key)?.prompt[locale]}</li>)}</ul></div>}
        {area.statements.some(s => !s.agrees) && <div><h4>{t("labels.less")}</h4><ul className="ec-list">{area.statements.filter(s => !s.agrees).map(s => <li key={s.key}>{ecItem(s.key)?.prompt[locale]}</li>)}</ul></div>}
      </div>}
      {area.frequencies.length > 0 && <>
        <h4>{t("labels.lastMonths")}</h4>
        <Frequencies rows={area.frequencies} t={t} locale={locale} format="frequency5" />
      </>}
      {area.quad && <div className="ec-quad">
        {(["caught", "spreading", "sharing", "steadying"] as const).map(q => <div key={q} className={area.quad![q] ? "on" : ""} data-ec-quad={q} data-on={area.quad![q]}>
          <b>{t(`${key}.quad.${q}.name`)}</b>{t(`${key}.quad.${q}.${area.quad![q] ? "on" : "off"}`)}
        </div>)}
      </div>}
      {area.area === "VER" && <p className="ec-muted">{t(`${key}.later`)}</p>}
      {area.area === "VER" ? thinkTry(`${key}.think`, `${key}.try`)
        : area.quad ? thinkTry(`${key}.think.${area.quad.prompt}`, `${key}.try.${area.quad.prompt}`)
        : area.top ? thinkTry(`${key}.think.${area.top}`, `${key}.try.${area.top}`) : null}
    </>}
  </article>;
}

function Example({ example, t, locale }: { example: { itemKey: string; option: string }; t: T; locale: EcLocale }) {
  const option = (ecItem(example.itemKey)?.options as EcScenarioOption[] | undefined)?.find(o => o.id === example.option);
  if (!option) return null;
  return <p className="ec-quote" data-ec-example={example.itemKey}><small>{t(`examples.${example.itemKey}`)}</small>{option[locale]}</p>;
}

function Statements({ rows, locale }: { rows: { key: string; value: number }[]; locale: EcLocale }) {
  return <ul className="ec-list">{rows.map(r => <li key={r.key}>
    {ecItem(r.key)?.prompt[locale]}
    <span className="ec-answer">{EC_MANIFEST.formats.agreement6.options.find(o => o.value === r.value)?.[locale]}</span>
  </li>)}</ul>;
}

function Frequencies({ rows, t, locale, format }: { rows: EcFrequency[]; t: T; locale: EcLocale; format: "frequency5" | "recent5" }) {
  const scale = EC_MANIFEST.formats[format];
  const never = rows.filter(r => r.value === 1 && (r.key === "VER-03" || r.key === "VER-04"));
  const shown = rows.filter(r => !never.includes(r)).sort((a, b) => (b.value === "did_not_occur" ? 0 : b.value) - (a.value === "did_not_occur" ? 0 : a.value));
  const label = (r: EcFrequency) => (r.value === "did_not_occur" ? EC_MANIFEST.formats.frequency5.did_not_occur[locale] : scale.options.find(o => o.value === r.value)?.[locale]);
  return <>
    {shown.length > 0 && <dl className="ec-freq">{shown.map(r => <Fragment key={r.key}><dt>{label(r)}</dt><dd data-ec-freq={r.key}>{t(`freqShort.${r.key}`)}</dd></Fragment>)}</dl>}
    {never.length > 0 && <ul className="ec-list">{never.map(r => <li key={r.key} data-ec-freq={r.key}>{t(`areas.VER.never.${r.key}`)}</li>)}</ul>}
  </>;
}
