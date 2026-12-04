import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import "@/features/reporting/emotional/ec-report.css";
import type { EcStoredAnswer } from "@/features/instruments/emotional/answers";
import { EC_FLOW_HREF, EC_REPORT_HREF } from "@/features/instruments/emotional/current";
import { ecGlanceSentence } from "@/features/reporting/emotional/EcGlance";
import { EcArc, arcDotTop, familyColor } from "@/features/reporting/emotional/EcVisuals";
import { EC_FAMILIES, EC_FAMILY_COLOR, type EcFamily } from "@/features/reporting/emotional/families";
import { buildEcReport, ecStrengths, type EcStrength } from "@/features/reporting/emotional/model";
import type { EcTeamData } from "@/features/reporting/emotional/teamData";
import { buildEcTeam } from "@/features/reporting/emotional/teamModel";
import { EC_LB, type EcLbCopy } from "@/features/reporting/langbericht/copy";
import { ecLongGlance, ecTeamAreaSentences, ecTeamStrengthLines, fill, listOf, loc } from "@/features/reporting/langbericht/ecLong";

/**
 * Kapitel „Im Miteinander (Emotionale Kompetenzen)“ im ausfuehrlichen Bericht (Paket 2, abgenommen am 04.12.2026,
 * https://claude.ai/artifact/2LBvWDVwykgYyn3oNQBgri). Zuerst, was jemand gut einbringt, dann „Wenn es schwierig wird“.
 * Vertrauen und Erholung stehen hier nie; die Fassung fuer Begleitung und Programme bekommt das Kapitel nicht (der Aufrufer
 * entscheidet das). Im Team nur, was get_ec_team liefert (gegenseitig je Bereich); wer nichts geteilt hat, wird nicht genannt.
 */
type T = Awaited<ReturnType<typeof getTranslations>>;

/** "**fett** und normal" → JSX (nur fuer unsere eigenen Vorlagen, nie fuer Eingaben von Personen). */
function bold(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*)/).map((part, index) => (part.startsWith("**") ? <b key={index}>{part.slice(2, -2)}</b> : <Fragment key={index}>{part}</Fragment>));
}


function StrengthList({ items, t, copy }: { items: EcStrength[]; t: T; copy: EcLbCopy }) {
  return (
    <ul className="lb-ec-strengths" data-lb-ec-strengths>
      {items.map((item) =>
        item.kind === "self" ? (
          <li key={item.key} data-strength={item.key}>
            <b>{copy.strengths[item.key].text}</b>
            <span>{copy.strengths[item.key].use}</span>
          </li>
        ) : (
          <li key={item.family} data-strength={`way-${item.family}`} style={{ borderLeftColor: EC_FAMILY_COLOR[item.family] }}>
            <b>{t(`families.${item.family}.name`)}: {t(`families.${item.family}.strength`)}</b>
            <span>{copy.wayUse[item.family]}</span>
          </li>
        ),
      )}
    </ul>
  );
}

/** Kasten in „Auf einen Blick“: die ersten beiden Saetze (Unter Druck, Im Konflikt). */
export async function IchEcBox({ locale, answers }: { locale: string; answers: EcStoredAnswer[] | null }) {
  if (!answers) return null;
  const t = await getTranslations("emotional.report");
  const rows = ecLongGlance(answers).slice(0, 2);
  if (rows.length === 0) return null;
  const copy = EC_LB[loc(locale)];
  return (
    <div className="lb-callout lb-glance-box" data-lb-ec-box>
      <b>{copy.title}</b>
      <ul className="lb-glance">
        {rows.map((row) => {
          const { lead, text } = ecGlanceSentence(t, row);
          return <li key={row.area}><b>{lead}</b> {text}</li>;
        })}
      </ul>
    </div>
  );
}

export async function IchEcChapter({ locale, id, kick, state, answers, noLinks }: {
  locale: string;
  id: string;
  kick: string;
  state: "done" | "started" | "open";
  answers: EcStoredAnswer[] | null;
  noLinks: boolean;
}) {
  const t = await getTranslations("emotional.report");
  const copy = EC_LB[loc(locale)];
  const head = (
    <>
      <p className="lb-kick">{kick} · {copy.beta}</p>
      <h2>{copy.title} <span className="lb-ec-sub">({copy.subtitle})</span></h2>
    </>
  );
  if (state !== "done" || !answers) {
    return (
      <section className="lb-page lb-i" id={id} data-lb-ec="empty">
        {head}
        <p className="lb-body">{state === "started" ? copy.started : copy.open}</p>
        {noLinks ? null : <p className="no-print"><Link href={EC_FLOW_HREF} className="text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">{state === "started" ? copy.startedCta : copy.openCta}</Link></p>}
      </section>
    );
  }
  const m = buildEcReport(answers, null);
  const names = Object.fromEntries(EC_FAMILIES.map((f) => [f, t(`families.${f}.name`)])) as Record<EcFamily, string>;
  const strengths = ecStrengths(answers);
  const hasSteady = strengths.some((s) => s.kind === "self" && s.key === "steady");
  const rows = ecLongGlance(answers);
  return (
    <section className="lb-page lb-i" id={id} data-lb-ec="done">
      {head}
      <p className="lb-lead">{copy.ichLead}</p>
      {!m.enough ? (
        <p className="lb-body">{t("notEnough")}</p>
      ) : (
        <>
          {strengths.length > 0 ? (
            <>
              <h3>{copy.strengthsIch}</h3>
              <StrengthList items={strengths} t={t} copy={copy} />
            </>
          ) : null}
          <h3>{copy.hard}</h3>
          <ul className="lb-glance">
            {rows.map((row) => {
              const { lead, text } = ecGlanceSentence(t, row);
              // Steht „Ruhe reinbringen“ schon oben bei den Staerken, nicht noch einmal (04.12.2026).
              const short = row.area === "UNS" && hasSteady && row.key.endsWith("_steady")
                ? copy.unsShort[row.key.startsWith("caught") ? "caught" : "calm"]
                : null;
              return <li key={row.area} data-area={row.area}><b>{lead}</b> {short ?? text}</li>;
            })}
          </ul>
          <div className="ec-report lb-ec-embed" data-lb-ec-arc>
            <p className="lb-glance-group">{copy.arc}</p>
            <div className="ec-arc-wrap">
              <EcArc tops={m.stations.map((s) => s.top)} />
              {m.stations.map((s, i) => <span key={s.station} className="ec-arc-dot" style={{ left: `${12.5 + i * 25}%`, top: arcDotTop(i), borderColor: familyColor(s.top) }} aria-hidden="true" />)}
              {m.stations.map((s, i) => <span key={`n${s.station}`} className="ec-arc-num" style={{ left: `${12.5 + i * 25}%` }} aria-hidden="true">{s.station}</span>)}
            </div>
            <ol className="lb-ec-stations">
              {m.stations.map((s) => (
                <li key={s.station} style={{ borderTopColor: familyColor(s.top) }}>
                  <span>{s.station} · {t(`arc.stations.${s.station}.name`)}</span>
                  <b style={{ color: familyColor(s.top) }}>{s.top === "mixed" ? t("arc.mixedName") : names[s.top]}</b>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}
      {noLinks ? null : <p className="no-print"><Link href={EC_REPORT_HREF} className="text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">{copy.fullIch}</Link></p>}
    </section>
  );
}



export async function TeamEcBox({ locale, data, chapterNumber }: { locale: string; data: EcTeamData | null; chapterNumber: number }) {
  const copy = EC_LB[loc(locale)];
  const model = data ? buildEcTeam(data.people) : null;
  const sentences = model?.ready ? ecTeamAreaSentences(model, locale) : [];
  const first = sentences.find((s) => s.area === "KON") ?? sentences[0];
  return (
    <div className="lb-callout" data-lbt-ec-box>
      <b>{copy.title}</b>
      {first ? <span className="lb-inline">{bold(`**${first.lead}** ${first.text}`)} {fill(copy.more, { n: String(chapterNumber) })}</span> : copy.waiting}
    </div>
  );
}

export async function TeamEcChapter({ locale, id, kick, data, teamId, noLinks }: {
  locale: string;
  id: string;
  kick: string;
  data: EcTeamData | null;
  teamId: string;
  noLinks: boolean;
}) {
  const t = await getTranslations("emotional.report");
  const l = loc(locale);
  const copy = EC_LB[l];
  const teamHref = `/teams/${encodeURIComponent(teamId)}/emotionale-kompetenzen`;
  const model = data ? buildEcTeam(data.people) : null;
  const head = (
    <>
      <p className="lb-kick">{kick} · {copy.beta}</p>
      <h2>{copy.title} <span className="lb-ec-sub">({copy.subtitle})</span></h2>
    </>
  );
  if (!model?.ready) {
    return (
      <section className="lb-page lb-i" id={id} data-lbt-ec="waiting">
        {head}
        <p className="lb-body">{copy.waiting}</p>
        {noLinks ? null : <p className="no-print"><Link href={teamHref} className="text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">{copy.waitingCta}</Link></p>}
      </section>
    );
  }
  const names = Object.fromEntries(EC_FAMILIES.map((f) => [f, t(`families.${f}.name`)])) as Record<EcFamily, string>;
  const basePeople = model.people.map((p) => (p.isViewer ? copy.you : p.name));
  const strengthLines = ecTeamStrengthLines(model, locale);
  const sentences = ecTeamAreaSentences(model, locale);
  const questions = model.differences.slice(0, 2).map((d) => t(`team.differQuestion.${d.family}`));
  const ready = model.people.filter((p) => p.states);
  return (
    <section className="lb-page lb-i" id={id} data-lbt-ec="ready">
      {head}
      <p className="lb-lead">{copy.teamLead} {fill(copy.base, { names: listOf(l, basePeople) })}</p>
      {strengthLines.length > 0 ? (
        <>
          <h3>{copy.strengthsTeam}</h3>
          <ul className="lb-glance" data-lbt-ec-strengths>{strengthLines.map((line) => <li key={line}>{bold(line)}</li>)}</ul>
        </>
      ) : null}
      {sentences.length > 0 ? (
        <>
          <h3>{copy.hard}</h3>
          <ul className="lb-glance" data-lbt-ec-areas>{sentences.map((s) => <li key={s.area} data-area={s.area}><b>{s.lead}</b> {s.text}</li>)}</ul>
        </>
      ) : null}
      {ready.length >= 2 ? (
        <div className="ec-report lb-ec-embed" data-lbt-ec-ways>
          <p className="lb-glance-group">{t("team.map.title")}</p>
          <ul className="ec-team-maplist">
            {EC_FAMILIES.map((f) => (
              <li key={f} style={{ borderLeftColor: EC_FAMILY_COLOR[f] }}>
                <span><i className="ec-ways-dot" style={{ background: EC_FAMILY_COLOR[f] }} aria-hidden="true" /> {names[f]}</span>
                <span className="ec-team-maplist-people">
                  {ready.filter((p) => p.states?.[f] === "oft").map((p) => <i key={p.personId} className="ec-team-letter" title={p.name}>{p.initial}</i>)}
                  {ready.filter((p) => p.states?.[f] === "selten").map((p) => <i key={p.personId} className="ec-team-letter ec-team-letter-rare" title={p.name}>{p.initial}</i>)}
                  {ready.every((p) => p.states?.[f] !== "oft" && p.states?.[f] !== "selten") ? <span className="ec-muted">–</span> : null}
                </span>
              </li>
            ))}
          </ul>
          <p className="lb-muted">{t("team.map.legend")} {ready.map((p) => `${p.initial} = ${p.name}`).join(" · ")}</p>
        </div>
      ) : null}
      {questions.length > 0 ? (
        <div className="lb-callout">
          <b>{copy.talk}</b>
          {questions.join(" ")}
        </div>
      ) : null}
      {noLinks ? null : <p className="no-print"><Link href={teamHref} className="text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">{copy.fullTeam}</Link></p>}
    </section>
  );
}
