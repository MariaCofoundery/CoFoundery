import Link from "next/link";
import { getTranslations } from "next-intl/server";
import "@/features/reporting/emotional/ec-report.css";
import { EcBetaNote } from "@/features/instruments/emotional/EcBetaNote";
import { setEcTeamShareAction } from "@/features/instruments/emotional/actions";
import { EC_FLOW_HREF, EC_REPORT_HREF } from "@/features/instruments/emotional/current";
import { EC_FAMILIES, EC_FAMILY_COLOR, type EcFamily } from "@/features/reporting/emotional/families";
import { EC_MAP, mapPoint } from "@/features/reporting/emotional/mapLayout";
import type { EcTeamData } from "@/features/reporting/emotional/teamData";
import { EC_SHAREABLE_AREAS, EC_TEAM_TALK_TOPIC, buildEcTeam, type EcTeamModel } from "@/features/reporting/emotional/teamModel";

/**
 * Teamvergleich „Emotionale Kompetenzen“ (02.12.2026). Oben die eigene Freigabe je Bereich, darunter der Vergleich aus
 * dem, was get_ec_team liefert (gegenseitig je Bereich). Vorgehensweisen nebeneinander, keine Bewertung von Personen.
 */
/** Personen bekommen einen neutralen dunklen Punkt mit Buchstaben; Farben gehoeren den Vorgehensweisen. */
const PERSON_COLOR = "#14152b";

export async function EcTeamView({ teamId, data, status }: { teamId: string; data: EcTeamData; status: string | null }) {
  const [t, tBeta] = await Promise.all([getTranslations("emotional.report"), getTranslations("emotional.beta")]);
  const m = buildEcTeam(data.people);
  const alle = t(m.count === 2 ? "team.both" : "team.all");
  const names = Object.fromEntries(EC_FAMILIES.map(f => [f, t(`families.${f}.name`)])) as Record<EcFamily, string>;
  const list = (items: string[]) => items.join(", ");

  return <div className="ec-report ec-team" data-ec-team>
    <EcBetaNote badge={tBeta("badge")} text={tBeta("text")} className="mt-5" />
    <p className="ec-notice">{t("team.notice")}</p>

    <section className="ec-block" data-ec-team-share>
      <h2>{t("team.share.title")}</h2>
      <p className="ec-muted">{t("team.share.text")}</p>
      {status === "gespeichert" && <p className="ec-note" role="status">{t("team.share.save")} ✓</p>}
      {data.ownHasResult ? <form action={setEcTeamShareAction} className="ec-share">
        <input type="hidden" name="teamId" value={teamId} />
        <div className="ec-share-grid">
          {EC_SHAREABLE_AREAS.map(area => <label key={area} className="ec-share-option">
            <input type="checkbox" name="areas" value={area} defaultChecked={data.ownAreas.includes(area)} />
            <span>{t(`areas.${area}.title`)}</span>
          </label>)}
        </div>
        <div className="ec-actions">
          <button className="ec-button">{t("team.share.save")}</button>
          <Link href={EC_REPORT_HREF} className="ec-link">{t("team.share.own")}</Link>
        </div>
        {data.ownAreas.length === 0 && <p className="ec-muted">{t("team.share.none")}</p>}
      </form> : <p>{t("team.share.noResult")} <Link href={EC_FLOW_HREF} className="ec-link">{t("team.share.start")}</Link></p>}
    </section>

    {!m.ready ? <p className="ec-card" data-ec-team-waiting>{t("team.waiting")}</p> : <>
      {m.people.filter(p => p.states).length >= 2 && <section className="ec-block" data-ec-team-map>
        <h2>{t("team.map.title")}</h2>
        <p className="ec-muted">{t("team.map.text")}</p>
        <TeamMap model={m} names={names} title={t("team.map.title")} />
        {/* Handy: dieselbe Aussage als Liste, damit nichts winzig wird oder sich ueberschneidet. */}
        <ul className="ec-team-maplist" data-ec-team-maplist>{EC_FAMILIES.map(f => <li key={f} style={{ borderLeftColor: EC_FAMILY_COLOR[f] }}>
          <span>{names[f]}</span>
          <span className="ec-team-maplist-people">{m.people.filter(p => p.states?.[f] === "oft").map(p => <i key={p.personId} className="ec-team-letter" title={p.name}>{p.initial}</i>)}</span>
        </li>)}</ul>
        <ul className="ec-legend">{m.people.filter(p => p.states).map(p => <li key={p.personId}><i className="ec-team-letter">{p.initial}</i>{p.name}</li>)}</ul>
      </section>}

      <section className="ec-block-plain">
        <div className="ec-team-three">
          <div data-ec-team-together>
            <h3>{t("team.together.title")}</h3>
            {m.strengths.length > 0 ? m.strengths.map(f => <p key={f}>{t(`team.strength.${f}`, { alle })}</p>) : <p className="ec-muted">{t("team.together.none")}</p>}
          </div>
          <div data-ec-team-differ>
            <h3>{t("team.differ.title")}</h3>
            {m.differences.length > 0 ? m.differences.map(d => <p key={d.family}>
              {t("team.differ.line", { family: names[d.family], often: list(d.often), rarely: list(d.rarely) })} {t(`team.differQuestion.${d.family}`)}
            </p>) : <p className="ec-muted">{t("team.differ.none")}</p>}
          </div>
          <div data-ec-team-practice>
            <h3>{t("team.practice.title")}</h3>
            {m.practice.length > 0 ? m.practice.map(f => <p key={f}>{t(`team.practiceText.${f}`, { alle })}</p>) : <p className="ec-muted">{t("team.practice.none")}</p>}
          </div>
        </div>
      </section>

      <section className="ec-block-plain">
        <h2>{t("team.areas.title")}</h2>
        <div className="ec-areas">
          {m.areas.map(area => <article key={area.area} className="ec-area" style={{ borderTopColor: "#7c3aed" }} data-ec-team-area={area.area} data-pattern={area.pattern}>
            <h3>{t(`areas.${area.area}.title`)}</h3>
            {area.area === "UNS" ? <>
              <ul className="ec-list">{area.people.map(p => <li key={p.personId}><b>{p.name}</b>
                <span className="ec-team-quad">{(["caught", "spreading", "sharing", "steadying"] as const).filter(q => p.uns?.[q]).map(q => t(`areas.UNS.quad.${q}.name`)).join(" · ") || "–"}</span>
              </li>)}</ul>
              {area.uns && <p>{t(`team.uns.${area.uns}`, { alle, count: area.steadyCount ?? 0, names: list(area.people.filter(p => p.uns?.steadying).map(p => p.name)) })}</p>}
            </> : <>
              <ul className="ec-list">{area.people.map(p => <li key={p.personId} className="ec-team-row"><b>{p.name}</b>
                <span style={{ color: p.top && p.top in EC_FAMILY_COLOR ? EC_FAMILY_COLOR[p.top as EcFamily] : undefined }}>
                  {area.area === "REF" ? t(`team.refGroup.${p.top}`) : p.top === "mixed" || !p.top ? t("arc.mixedName") : names[p.top as EcFamily]}
                </span>
              </li>)}</ul>
              <p>{t(`team.areas.${area.pattern}`)}</p>
            </>}
            <div className="ec-think"><div><span>{t("team.areas.talk")}</span>{t(`team.talk.${area.area}`)}</div>
              <div><span>&nbsp;</span><Link href={`/teams/${encodeURIComponent(teamId)}/setup/${EC_TEAM_TALK_TOPIC[area.area]}`}>{t("takeaways.topicLink", { topic: t(`takeaways.topics.${EC_TEAM_TALK_TOPIC[area.area]}`) })}</Link></div></div>
          </article>)}
        </div>
      </section>
    </>}
  </div>;
}

/** Eure Landkarte: feste Plaetze wie im eigenen Bericht; je Person ein Buchstabe dort, wo sie etwas oft waehlt. */
function TeamMap({ model, names, title }: { model: EcTeamModel; names: Record<EcFamily, string>; title: string }) {
  const { x0, y0, x1, y1 } = EC_MAP;
  const people = model.people.filter(p => p.states);
  return <svg className="ec-map ec-map-wide" viewBox={`0 0 ${EC_MAP.width} ${EC_MAP.height - 40}`} role="img" aria-label={title}>
    <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx="18" fill="#f7f6fb" />
    <line x1={(x0 + x1) / 2} y1={y0 + 10} x2={(x0 + x1) / 2} y2={y1 - 10} stroke="#e3e8f2" strokeDasharray="3 6" />
    <line x1={x0 + 10} y1={(y0 + y1) / 2} x2={x1 - 10} y2={(y0 + y1) / 2} stroke="#e3e8f2" strokeDasharray="3 6" />
    {EC_FAMILIES.map(f => {
      const { x, y } = mapPoint(f);
      const here = people.filter(p => p.states![f] === "oft");
      return <g key={f} data-ec-team-family={f}>
        <circle cx={x} cy={y} r="5" fill="#cbd5e1" />
        {here.map((p, k) => {
          const dx = (k - (here.length - 1) / 2) * 30;
          return <g key={p.personId}><circle cx={x + dx} cy={y} r="14" fill={PERSON_COLOR} /><text x={x + dx} y={y + 5} textAnchor="middle" className="ec-team-initial">{p.initial}</text></g>;
        })}
        <text x={x} y={y + 34} textAnchor="middle" className="ec-team-maplabel">{names[f]}</text>
      </g>;
    })}
  </svg>;
}
