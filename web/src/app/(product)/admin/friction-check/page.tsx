import Link from "next/link";
import type { Metadata } from "next";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { MAP_GROUPS, type MapState } from "@/features/frictionCheck/content";
import {
  CLICK_LABELS, funnel, focusBars, goalBars, MIN_CELL, needBars, parseStats, patternBars, stageBars, worldSplits, type Bar,
} from "@/features/frictionCheck/adminStats";
import { GroupShape } from "@/features/frictionCheck/FrictionMap";
import { MAP_COLORS } from "@/features/frictionCheck/palette";
import a from "@/features/frictionCheck/frictionAdmin.module.css";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const PERIODS = [["30", "30 Tage"], ["90", "90 Tage"], ["all", "Alles"]] as const;

/**
 * Founder Friction Check - Auswertung (nur Plattform-Admins).
 * Oben die anonymen Zaehler (immer erfasst, ohne Inhalt). Darunter die Antworten - nur von Menschen, die am Ende
 * ausdruecklich "Ja, anonym mitzaehlen" gesagt haben. Zahlen unter 5 werden nicht gezeigt. Keine Einzelantworten,
 * keine Personen, keine Rangliste.
 */
export default async function AdminFrictionCheckPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const client = await requirePlatformAdmin();
  const params = await searchParams;
  const period = PERIODS.some(([key]) => key === params.zeitraum) ? String(params.zeitraum) : "30";
  const from = period === "all" ? null : new Date(Date.now() - Number(period) * 86_400_000).toISOString().slice(0, 10);
  const { data, error } = await client.rpc("admin_friction_check_stats", { p_from: from });
  const stats = parseStats(error ? null : data);
  const flow = funnel(stats);
  const flowMax = Math.max(1, ...flow.map((b) => b.count));
  const enough = stats.responses >= MIN_CELL;
  const dayMax = Math.max(1, ...stats.days.map((d) => d.start ?? 0));
  const clicks = Object.entries(CLICK_LABELS).map(([id, label]) => ({ id, label, count: stats.events[id] ?? 0 }));

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/admin" className="text-small font-semibold text-action-ink underline-offset-4 hover:underline">← Admin</Link>
      <h1 className="mt-4 text-display font-bold text-ink">Founder Friction Check</h1>
      <p className="mt-2 max-w-3xl text-lead text-ink-soft">
        Wie viele den Check nutzen und was sie beschäftigt. Die Zähler oben sind anonym und enthalten keine Antworten. Die Verteilungen unten stammen nur von Menschen, die am Ende ausdrücklich zugestimmt haben. Zahlen unter {MIN_CELL} zeigen wir nicht.
      </p>
      <p className="mt-2 text-small text-ink-soft"><Link href="/founder-friction-check" className="underline underline-offset-4">Check öffnen (Vorschau)</Link></p>

      <nav className={a.periods} aria-label="Zeitraum">
        {PERIODS.map(([key, label]) => (
          <Link key={key} href={`/admin/friction-check?zeitraum=${key}`} className={`${a.period} ${period === key ? a.periodOn : ""}`} aria-current={period === key ? "page" : undefined}>{label}</Link>
        ))}
      </nav>

      {error ? <p role="alert" className="mb-5 rounded-xl bg-amber-50 px-4 py-3 text-amber-900">Die Auswertung konnte nicht geladen werden.</p> : null}

      <div className={a.grid}>
        <section className={`${a.card} ${a.full}`} aria-labelledby="fc-tiles">
          <h2 id="fc-tiles" className={a.title}>Auf einen Blick</h2>
          <p className={a.sub}>Anonyme Zähler im gewählten Zeitraum.</p>
          <div className={a.tiles}>
            {[["start", "Check gestartet"], ["results", "Ergebnis gesehen"], ["mail_newsletter", "Newsletter angefragt"], ["responses", "Antworten mit Ja"]].map(([id, label]) => {
              const value = id === "results" ? (stats.events.result ?? 0) + (stats.events.result_neutral ?? 0) : id === "responses" ? stats.responses : stats.events[id] ?? 0;
              return <div key={id} className={a.tile}><span className={a.tileNum}>{value.toLocaleString("de-DE")}</span><span className={a.tileLabel}>{label}</span></div>;
            })}
          </div>
        </section>

        <section className={a.card} aria-labelledby="fc-flow">
          <h2 id="fc-flow" className={a.title}>Der Weg durch den Check</h2>
          <p className={a.sub}>Wie weit Menschen kommen. Seitenaufrufe zählen jedes Öffnen.</p>
          <BarList bars={flow} max={flowMax} color="#7c3aed" />
        </section>

        <section className={a.card} aria-labelledby="fc-days">
          <h2 id="fc-days" className={a.title}>Starts pro Tag</h2>
          <p className={a.sub}>Zeigen mit der Maus oder Tab zeigt den Tag.</p>
          {stats.days.length ? (
            <>
              <div className={a.days} role="list">
                {stats.days.map((d) => {
                  const label = `${new Date(`${d.day}T12:00:00`).toLocaleDateString("de-DE", { day: "numeric", month: "short" })}: ${d.start ?? 0} gestartet, ${d.result ?? 0} Ergebnisse`;
                  return (
                    <span key={d.day} role="listitem" tabIndex={0} title={label} aria-label={label} className={a.day}>
                      <span className={a.dayBar} style={{ height: `${Math.max(2, ((d.start ?? 0) / dayMax) * 100)}%` }} />
                    </span>
                  );
                })}
              </div>
              <div className={a.dayAxis}><span>{fmtDay(stats.days[0].day)}</span><span>{fmtDay(stats.days[stats.days.length - 1].day)}</span></div>
            </>
          ) : <p className={a.few}>Noch keine Starts im Zeitraum.</p>}
        </section>

        <section className={`${a.card} ${a.full}`} aria-labelledby="fc-worlds">
          <h2 id="fc-worlds" className={a.title}>Was in den Situationen gewählt wurde</h2>
          <p className={a.sub}>Nur Antworten mit Ja ({stats.responses.toLocaleString("de-DE")}). Je Situation, wie sich die Antworten auf die vier Gruppen der Landkarte verteilen. Keine Wertung: keine Gruppe ist besser als eine andere.</p>
          <ul className={a.legend}>
            {MAP_GROUPS.map((g) => <li key={g.id}><GroupShape state={g.id} size={16} />{g.title}</li>)}
            <li><span className={a.swatchSkip} aria-hidden="true" />Übersprungen / weiß nicht</li>
          </ul>
          {worldSplits(stats).map((w) => (
            <div key={w.world} className={a.worldRow}>
              <div className={a.worldHead}><span>{w.title}</span><span className={a.worldN}>{w.enough ? `${w.total} Antworten` : ""}</span></div>
              {w.enough ? (
                <>
                  <div className={a.stack} role="img" aria-label={`${w.title}: ${w.parts.map((p) => `${p.label} ${p.count}`).join(", ")}`}>
                    {w.parts.filter((p) => p.count > 0).map((p) => (
                      <span key={p.id} className={a.seg} title={`${p.label}: ${p.count}`} style={{ width: `${(p.count / w.total) * 100}%`, background: p.id === "skip" ? "#d6d3e3" : MAP_COLORS[p.id as MapState] }} />
                    ))}
                  </div>
                  <div className={a.segLabels}>
                    {w.parts.map((p) => <span key={p.id}>{p.label}: {p.count > 0 && p.count < MIN_CELL ? "unter 5" : p.count}</span>)}
                  </div>
                </>
              ) : <p className={a.few}>Noch zu wenige Antworten für eine Verteilung.</p>}
            </div>
          ))}
        </section>

        {[["Wo Menschen stehen", "Phase aus der ersten Frage.", stageBars(stats)], ["Was sie voranbringen wollen", "Ziel für die nächsten zwei Wochen.", goalBars(stats)], ["Welches Thema sie gewählt haben", "Der selbst gewählte Schwerpunkt.", focusBars(stats)], ["Was vorher passieren müsste", "Der selbst gewählte Bedarf.", needBars(stats)]].map(([title, sub, list]) => (
          <section key={title as string} className={a.card} aria-label={title as string}>
            <h2 className={a.title}>{title as string}</h2>
            <p className={a.sub}>{sub as string} Nur Antworten mit Ja.</p>
            {enough ? <BarList bars={list as Bar[]} max={Math.max(1, ...(list as Bar[]).map((b) => b.count))} color="#2f6fd0" /> : <p className={a.few}>Ab {MIN_CELL} Antworten zeigen wir hier die Verteilung.</p>}
          </section>
        ))}

        <section className={a.card} aria-labelledby="fc-pattern">
          <h2 id="fc-pattern" className={a.title}>Hinweise, die erschienen sind</h2>
          <p className={a.sub}>„Was zusammenhängen könnte“ und „Ein zweiter Blick“. Nur Antworten mit Ja.</p>
          {enough ? <BarList bars={patternBars(stats)} max={Math.max(1, ...patternBars(stats).map((b) => b.count))} color="#0f9aa0" /> : <p className={a.few}>Ab {MIN_CELL} Antworten zeigen wir hier die Verteilung.</p>}
        </section>

        <section className={a.card} aria-labelledby="fc-clicks">
          <h2 id="fc-clicks" className={a.title}>Was angeklickt wurde</h2>
          <p className={a.sub}>Anonyme Zähler auf der Ergebnisseite.</p>
          <table className={a.table}>
            <thead><tr><th scope="col">Aktion</th><th scope="col">Anzahl</th></tr></thead>
            <tbody>{clicks.map((c) => <tr key={c.id}><td>{c.label}</td><td>{c.count.toLocaleString("de-DE")}</td></tr>)}</tbody>
          </table>
        </section>
      </div>
    </main>
  );
}

function fmtDay(day: string) {
  return new Date(`${day}T12:00:00`).toLocaleDateString("de-DE", { day: "numeric", month: "short" });
}

function BarList({ bars, max, color }: { bars: Bar[]; max: number; color: string }) {
  return (
    <ul className={a.bars}>
      {bars.map((b) => (
        <li key={b.id} className={a.row} title={b.hidden ? `${b.label}: unter ${MIN_CELL}` : `${b.label}: ${b.count}`}>
          <span className={a.rowLabel}>{b.label}</span>
          <span className={a.track}>
            <span className={`${a.fill} ${b.hidden || b.count === 0 ? a.fillMuted : ""}`} style={{ width: b.hidden ? "0%" : `${(b.count / max) * 100}%`, background: b.hidden || b.count === 0 ? undefined : color }} />
          </span>
          <span className={`${a.value} ${b.hidden ? a.hiddenVal : ""}`}>{b.hidden ? `unter ${MIN_CELL}` : b.count.toLocaleString("de-DE")}</span>
        </li>
      ))}
    </ul>
  );
}
