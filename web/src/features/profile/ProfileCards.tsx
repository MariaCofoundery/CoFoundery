import Link from "next/link";
import type { EcGlanceRow } from "@/features/reporting/emotional/model";
import { EcGlanceList } from "@/features/reporting/emotional/EcGlance";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import type { AppLocale } from "@/i18n/config";
import type { PersonStrength } from "@/features/capability/strengthData";
import type { DirectionStatement } from "@/features/direction/directionStatementData";
import type { PersonResource } from "@/features/ai/personResources";
import type { CapabilityMap } from "@/features/reporting/capabilityMapModel";
import type { VentureSnapshot } from "@/features/reporting/ventureSnapshotData";
import type { SnapshotFact } from "@/features/reporting/ventureSnapshotModel";
import { validProductProfile, type ProductProfile } from "@/features/reporting/workstyle/model";
import { individualNarratives } from "@/features/reporting/workstyle/narrative";
import { workstyleAreas } from "@/features/reporting/workstyle/display";
import { valueName, type PersonValue, type ValueKey } from "@/features/values/valuesModel";
import type { ShortProfile } from "@/features/strengths/shortProfileData";
import { WorkstyleScale } from "@/features/profile/WorkstyleScale";
import { ExpandAllButton } from "@/features/profile/ExpandAllButton";
import "@/features/profile/profile-cards.css";

/**
 * "Dein Profil auf einen Blick" als Karten (Entwurf 28.11.2026, von Maria abgenommen).
 *
 * Jede Karte zeigt ihr Wichtigstes ohne Klick; das Ausfuehrliche klappt darunter auf. Die Farbe sagt, welcher Teil
 * gemeint ist (Arbeitsweise violett, Faehigkeiten gruen, Staerken gelb, Vorhaben rot, Antrieb magenta, Werte indigo,
 * Hintergrund tuerkis, Kurzprofil grau) - nie, wie gut etwas ist. Keine Zahl, kein Gesamtwert, keine Ampel: Die
 * Stufenpunkte bei den Faehigkeiten zeigen die eigene Angabe, die Punkte der Arbeitsweise sind Situationen.
 *
 * Der vollstaendige Bericht steht darunter und bleibt unveraendert die Quelle fuer alles Ausfuehrliche.
 * Alle Daten kommen fertig herein (`profileReadModel`, Werte, Kurzprofil); diese Datei laedt und rechnet nichts.
 */
export type ProfileCardsProps = {
  locale: AppLocale;
  workstyle: ProductProfile | null;
  strengths: PersonStrength[];
  capabilityMap: CapabilityMap;
  areaLabel: (areaId: string) => string;
  direction: DirectionStatement[];
  snapshot: VentureSnapshot;
  /** Die eigenen Antworten der Beta (die einzige Fassung seit 12.11.2026); hat Vorrang vor den früheren Antworten (`snapshot`, v1). */
  ventureBeta: {
    /** `earlier`: nur die frühere Fassung (Beta 1) ist abgegeben - ihre unveränderten Antworten, mit Hinweis auf die neuen Fragen. */
    state: "draft" | "submitted" | "earlier";
    blocks: { key: string; title: string; lines: string[] }[];
    figures: { id: string; value: string; unit: string | null }[];
    chips: { id: string; text: string; count: number }[];
  } | null;
  /** null = es gibt (noch) kein Vorhaben, also kein Team: dann fuehrt die Karte zum Einladen statt in einen Fragebogen, der sofort zuruecklenkt. */
  ventureName: string | null;
  values: PersonValue[];
  valuesShared: boolean;
  background: { place: string | null; industries: string[]; expertise: string[]; resources: PersonResource[] };
  shortProfile: ShortProfile | null;
  /** Fuenfter Ich-Teil (seit 02.12.2026): nur der eigene Stand und die haeufigsten Vorgehensweisen, nie eine Stufe. */
  /** Vorschau (03.12.2026): bis zu vier Saetze aus Unter Druck, Im Konflikt, Stimmung im Team, Feedback - nie Vertrauen oder Erholung. */
  emotional: { state: "done" | "started" | "open"; glance: EcGlanceRow[] };
  hrefs: { work: string; strengths: string; capability: string; venture: string; direction: string; values: string; background: string; shortProfile: string; emotional: string };
};

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
);
const ICONS = {
  work: <Svg><path d="M4 18V9M10 18V5M16 18v-7M22 18H2" /></Svg>,
  strengths: <Svg><path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" /></Svg>,
  capability: <Svg><rect x="3" y="8" width="18" height="12" rx="3" /><path d="M9 8V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5V8M3 13.5h18M10.5 13.5V15h3v-1.5" /></Svg>,
  venture: <Svg><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></Svg>,
  direction: <Svg><path d="M12 21s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.4-7 10-7 10z" /></Svg>,
  values: <Svg><path d="M12 3v18M5 8l7-5 7 5M5 16l7 5 7-5" /></Svg>,
  background: <Svg><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1-4 4-6 7-6s6 2 7 6" /></Svg>,
  short: <Svg><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M7 10h6M7 14h10" /></Svg>,
};
const CHEVRON = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

function More({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <details className="pc-more">
      <summary>
        {label}
        {hint ? <span className="pc-muted" style={{ fontWeight: 500 }}>{hint}</span> : null}
        {CHEVRON}
      </summary>
      <div className="pc-detail">{children}</div>
    </details>
  );
}

function Level({ level }: { level: number | null }) {
  if (!level) return null;
  return (
    <span className="pc-lvl" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <i key={n} className={n <= level ? "f" : ""} />
      ))}
    </span>
  );
}

/** Kurze Einheit fuer die Kacheln ("Stunden pro Woche" -> "Std."); unbekannte Einheiten bleiben, wie sie angegeben wurden. */
const shortUnit = (unit: string) => (/^stunden/i.test(unit) ? "Std." : /^hours/i.test(unit) ? "h" : /^monat/i.test(unit) ? "Mon." : /^months/i.test(unit) ? "mo." : unit);

const factOf = (snapshot: VentureSnapshot, itemId: string): SnapshotFact | null =>
  snapshot.status === "none" ? null : snapshot.cards.flatMap((card) => card.facts).find((fact) => fact.itemId === itemId) ?? null;

export async function ProfileCards(props: ProfileCardsProps) {
  const [t, tf, tCap, tVal, tDir, tEc] = await Promise.all([
    getTranslations("profile.cards"),
    getTranslations("profile.founderProfile"),
    getTranslations("capability"),
    getTranslations("profile.values"),
    getTranslations("direction.statements.facets"),
    getTranslations("emotional.report"),
  ]);
  const { locale, workstyle, strengths, capabilityMap, direction, snapshot, values, background, shortProfile, emotional, hrefs } = props;
  const number = new Intl.NumberFormat(locale === "en" ? "en-GB" : "de-DE");
  const money = (amount: number, currency: string) => `${number.format(amount)} ${currency === "EUR" ? "€" : currency}`.trim();

  // ---------------------------------------------------------------- Arbeitsweise
  const workOk = workstyle && validProductProfile(workstyle) ? workstyle : null;
  const areas = workstyleAreas(locale);
  const narratives = workOk ? individualNarratives(workOk, locale) : [];

  // ---------------------------------------------------------------- Faehigkeiten
  const rows = capabilityMap.families.flatMap((family) => family.rows);
  const roleLabel = (role: string) => tf(`bring.roles.${role}`);

  // ---------------------------------------------------------------- Vorhaben
  const figure = (id: string) => {
    const fact = factOf(snapshot, id);
    return fact?.kind === "figure" ? `${number.format(fact.number)}` : fact?.kind === "money" ? money(fact.amount, fact.currency) : null;
  };
  const unitOf = (id: string) => {
    const fact = factOf(snapshot, id);
    return fact?.kind === "figure" ? fact.unit : null;
  };
  const ventureFacts = (["R01", "R02", "R05", "B01"] as const).flatMap((id) => {
    const value = figure(id);
    return value ? [{ id, value, unit: unitOf(id) }] : [];
  });
  // Beta: Kacheln und Kurzsätze vorn, alle Blöcke als ganze Sätze unter "mehr" (dieselben Sätze wie die eigene Zusammenfassung).
  const betaBlocks = props.ventureBeta?.blocks ?? [];
  const betaMore = betaBlocks;
  const limits = factOf(snapshot, "L01");
  const goals = factOf(snapshot, "S01_top");
  const vision = factOf(snapshot, "S04");

  // ---------------------------------------------------------------- Werte
  const valueNames = values.map((value) => valueName(value, (key: ValueKey) => tVal(`names.${key}`)));

  return (
    <div className="pc-root" id="profil-karten">
      <div className="pc-bar no-print">
        <ExpandAllButton target="#profil-karten" openLabel={t("expandAll")} closeLabel={t("collapseAll")} />
      </div>

      <div className="pc-grid">
        {/* 1 ARBEITSWEISE */}
        <article className="pc-card pc-v pc-s7" id="karte-arbeit" aria-labelledby="karte-arbeit-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.work}</span>
              <h3 id="karte-arbeit-titel">{t("work.title")}</h3>
            </div>
            {workOk ? (
              <>
                <div className="pc-axes">
                  {areas.map((area) => (
                    <WorkstyleScale
                      key={area.key}
                      profile={workOk}
                      areaKey={area.key}
                      locale={locale}
                      labels={{ depends: t("work.depends"), middle: t("work.middle"), notEnough: t("work.notEnough") }}
                    />
                  ))}
                </div>
              </>
            ) : (
              <div className="pc-empty">
                <p className="pc-muted">{t("work.empty")}</p>
                <Link href={hrefs.work}>{t("work.cta")}</Link>
              </div>
            )}
          </div>
          {workOk ? (
            <More label={t("work.more")} hint={t("work.moreHint")}>
              <ul>
                {narratives
                  .filter(({ narrative }) => narrative.pattern.kind !== "insufficient")
                  .map(({ area, narrative }) => (
                    <li key={area.key}>
                      <b>{areas.find((entry) => entry.key === area.key)?.team}</b>
                      <small>
                        {narrative.core}
                        {narrative.teamHint ? ` ${t("work.forTeam")} ${narrative.teamHint}` : ""}
                      </small>
                    </li>
                  ))}
              </ul>
            </More>
          ) : null}
          <div className="pc-foot">
            <span className="pc-muted">{t("work.note")}</span>
            {/* Meine Antworten (03.12.2026): jede Frage im Wortlaut mit der eigenen Antwort, nur mit eigenem Arbeitsprofil. */}
            {hrefs.work === "/me/profile/workstyle" ? <Link href="/me/profile/workstyle/antworten" data-my-answers>{t("work.answers")}</Link> : null}
            <Link href={hrefs.work}>{t("work.open")}</Link>
          </div>
        </article>

        {/* 2 STAERKEN */}
        <article className="pc-card pc-a pc-s5" id="karte-staerken" aria-labelledby="karte-staerken-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.strengths}</span>
              <h3 id="karte-staerken-titel">{t("strengths.title")}</h3>
            </div>
            {strengths.length > 0 ? (
              <>
                <ul className="pc-chips">
                  {strengths.slice(0, 10).map((strength) => (
                    <li className="pc-chip" key={strength.id}>
                      {strength.label ?? strength.statement}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="pc-empty">
                <p className="pc-muted">{t("strengths.empty")}</p>
                <Link href={hrefs.strengths}>{t("strengths.cta")}</Link>
              </div>
            )}
          </div>
          {strengths.length > 0 ? (
            <More label={t("strengths.more")}>
              <ul>
                {strengths.map((strength) => (
                  <li key={strength.id}>
                    <b>{strength.label ?? strength.statement}</b>
                    <small>
                      {tf("strengths.self")}: {strength.selfFrequency ? tCap(`strengths.frequencies.${strength.selfFrequency}`) : tf("strengths.unanswered")}
                      {strength.reflectedWho && strength.reflectedFrequency
                        ? ` · ${tCap(`strengths.groups.${strength.reflectedWho}`)}: ${tCap(`strengths.frequencies.${strength.reflectedFrequency}`)}`
                        : ""}
                    </small>
                  </li>
                ))}
              </ul>
            </More>
          ) : null}
          {/* Leere Karte: der Weg steht schon im Kasten - kein zweiter Knopf zum selben Ziel (Durchsicht 30.11.2026). */}
          {strengths.length > 0 ? (
          <div className="pc-foot">
            <span />
            <Link href={hrefs.strengths}>{t("edit")}</Link>
          </div>
          ) : null}
        </article>

        {/* 3 FAEHIGKEITEN */}
        <article className="pc-card pc-e pc-s5" id="karte-faehigkeiten" aria-labelledby="karte-faehigkeiten-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.capability}</span>
              <h3 id="karte-faehigkeiten-titel">{t("capability.title")}</h3>
            </div>
            {rows.length > 0 ? (
              <>
                <ul className="pc-chips">
                  {rows.slice(0, 4).map((row) => (
                    <li className="pc-chip" key={row.areaId}>
                      {props.areaLabel(row.areaId)}
                      {row.role === "own" || row.role === "contribute" ? (
                        <>
                          {" · "}
                          <b>{roleLabel(row.role)}</b>
                        </>
                      ) : null}
                    </li>
                  ))}
                  {rows.length > 4 ? <li className="pc-chip pc-line">{t("capability.more", { count: rows.length - 4 })}</li> : null}
                </ul>
              </>
            ) : (
              <div className="pc-empty">
                <p className="pc-muted">{t("capability.empty")}</p>
                <Link href={hrefs.capability}>{t("capability.cta")}</Link>
              </div>
            )}
          </div>
          {rows.length > 0 ? (
            <More label={t("capability.moreLabel")}>
              <ul className="pc-rows">
                {rows.map((row) => (
                  <li key={row.areaId}>
                    <span>
                      <b>{props.areaLabel(row.areaId)}</b>
                      <Level level={row.level} />
                    </span>
                    <small>
                      {row.role === "unset" ? roleLabel("unset") : roleLabel(row.role)}
                      {row.level ? ` · ${tCap(`levels.${row.level}`)}` : ""}
                    </small>
                  </li>
                ))}
              </ul>
              <p className="pc-muted">{tf("bring.intro")}</p>
            </More>
          ) : null}
          {/* Leere Karte: der Weg steht schon im Kasten - kein zweiter Knopf zum selben Ziel (Durchsicht 30.11.2026). */}
          {rows.length > 0 ? (
          <div className="pc-foot">
            <span />
            <Link href={hrefs.capability}>{t("edit")}</Link>
          </div>
          ) : null}
        </article>

        {/* 4 VORHABEN */}
        <article className="pc-card pc-r pc-s7" id="karte-vorhaben" aria-labelledby="karte-vorhaben-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.venture}</span>
              <h3 id="karte-vorhaben-titel">{t("venture.title")}</h3>
            </div>
            {props.ventureBeta && props.ventureBeta.blocks.length > 0 ? (
              <>
                {props.ventureBeta.state === "draft" ? <p className="pc-chip pc-line">{t("venture.draft")}</p> : null}
                {props.ventureBeta.state === "earlier" ? <p className="pc-earlier" data-venture-earlier>{t("venture.earlier")}</p> : null}
                {props.ventureBeta.figures.length > 0 ? (
                  <div className="pc-facts">
                    {props.ventureBeta.figures.map((figure) => (
                      <div className="pc-fact" key={figure.id}>
                        <strong>{figure.unit ? `${figure.value} ${shortUnit(figure.unit)}` : figure.value}</strong>
                        <span>{t(`venture.betaFacts.${figure.id}`)}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
                {props.ventureBeta.chips.length > 0 ? (
                  <ul className="pc-chips">
                    {props.ventureBeta.chips.map((chip) => (
                      <li className="pc-chip pc-line" key={chip.id}>
                        <b>{t(`venture.betaChips.${chip.id}`, { count: chip.count })}:</b> {chip.text}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </>
            ) : snapshot.status !== "none" && ventureFacts.length > 0 ? (
              <>
                <div className="pc-facts">
                  {ventureFacts.map((fact) => (
                    <div className="pc-fact" key={fact.id}>
                      <strong>{fact.unit ? `${fact.value} ${shortUnit(fact.unit)}` : fact.value}</strong>
                      <span>{t(`venture.facts.${fact.id}`)}</span>
                    </div>
                  ))}
                </div>
                {limits?.kind === "chips" ? (
                  <ul className="pc-chips">
                    {limits.chips.slice(0, 3).map((chip) => (
                      <li className="pc-chip pc-line" key={chip}>
                        {t("venture.limit", { text: chip })}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </>
            ) : (
              <div className="pc-empty">
                <p className="pc-muted">{props.ventureName === null ? t("venture.noTeam") : t("venture.empty")}</p>
                <Link href={hrefs.venture}>{props.ventureName === null ? t("venture.noTeamCta") : t("venture.cta")}</Link>
              </div>
            )}
          </div>
          {props.ventureBeta && props.ventureBeta.blocks.length > 0 ? (
            betaMore.length > 0 ? (
            <More label={t("venture.more")}>
              {betaMore.map((block) => (
                <div key={block.key}>
                  <h4>{block.title}</h4>
                  <p>{block.lines.join(" ")}</p>
                </div>
              ))}
            </More>
            ) : null
          ) : snapshot.status !== "none" && (goals || vision) ? (
            <More label={t("venture.more")}>
              {goals?.kind === "chips" ? (
                <div>
                  <h4>{t("venture.goals")}</h4>
                  <p>{goals.chips.join(" · ")}</p>
                </div>
              ) : null}
              {vision?.kind === "quote" ? (
                <div>
                  <h4>{t("venture.vision")}</h4>
                  <p>{vision.text}</p>
                </div>
              ) : null}
            </More>
          ) : null}
          <div className="pc-foot">
            <span className="pc-muted">{t("venture.note")}</span>
            {(props.ventureBeta && props.ventureBeta.blocks.length > 0) || (snapshot.status !== "none" && ventureFacts.length > 0) ? (
              <Link href={props.ventureBeta ? hrefs.venture : "#vorhaben"}>{t("venture.open")}</Link>
            ) : null}
          </div>
        </article>

        {/* 5 ANTRIEB */}
        <article className="pc-card pc-f pc-s4" id="karte-antrieb" aria-labelledby="karte-antrieb-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.direction}</span>
              <h3 id="karte-antrieb-titel">{t("direction.title")}</h3>
            </div>
            {direction.length > 0 ? (
              <>
                <p className="pc-quote">{direction[0].statement}</p>
                {direction[1] ? <p className="pc-muted">{direction[1].statement}</p> : null}
              </>
            ) : (
              <div className="pc-empty">
                <p className="pc-muted">{t("direction.empty")}</p>
                <Link href={hrefs.direction}>{t("direction.cta")}</Link>
              </div>
            )}
          </div>
          {direction.length > 2 ? (
            <More label={t("direction.more", { count: direction.length })}>
              <ul>
                {direction.map((statement) => (
                  <li key={statement.id}>
                    <small>{tDir(statement.facet)}</small>
                    {statement.statement}
                  </li>
                ))}
              </ul>
            </More>
          ) : null}
        </article>

        {/* 6 WERTE */}
        <article className="pc-card pc-i pc-s4" id="karte-werte" aria-labelledby="karte-werte-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.values}</span>
              <h3 id="karte-werte-titel">{t("values.title")}</h3>
            </div>
            {values.length > 0 ? (
              <>
                <ol className="pc-chips">
                  {valueNames.map((name, index) => (
                    <li className="pc-chip" key={`${index}-${name}`}>
                      <b>{index + 1}</b> {name}
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <div className="pc-empty">
                <p className="pc-muted">{t("values.empty")}</p>
                <Link href={hrefs.values}>{t("values.cta")}</Link>
              </div>
            )}
          </div>
          {values.some((value) => value.meaning) ? (
            <More label={t("values.more")}>
              <ul>
                {values.map((value, index) =>
                  value.meaning ? (
                    <li key={`${index}-${valueNames[index]}`}>
                      <b>{valueNames[index]}</b>
                      <small>{value.meaning}</small>
                    </li>
                  ) : null,
                )}
              </ul>
            </More>
          ) : null}
          {/* Leere Karte: der Weg steht schon im Kasten - kein zweiter Knopf zum selben Ziel (Durchsicht 30.11.2026). */}
          {values.length > 0 ? (
          <div className="pc-foot">
            <span />
            <Link href={hrefs.values}>{t("edit")}</Link>
          </div>
          ) : null}
        </article>

        {/* 7 HINTERGRUND */}
        <article className="pc-card pc-c pc-s4" id="karte-hintergrund" aria-labelledby="karte-hintergrund-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.background}</span>
              <h3 id="karte-hintergrund-titel">{t("background.title")}</h3>
            </div>
            {background.place || background.industries.length > 0 || background.expertise.length > 0 ? (
              <>
                <ul className="pc-chips">
                  {background.place ? <li className="pc-chip">{background.place}</li> : null}
                  {background.industries.slice(0, 3).map((entry) => (
                    <li className="pc-chip" key={entry}>
                      {entry}
                    </li>
                  ))}
                </ul>
                {background.expertise.length > 0 ? <p className="pc-muted">{t("background.expertise", { list: background.expertise.join(" · ") })}</p> : null}
              </>
            ) : (
              <div className="pc-empty">
                <p className="pc-muted">{t("background.empty")}</p>
                <Link href={hrefs.background}>{t("background.cta")}</Link>
              </div>
            )}
          </div>
          {background.resources.length > 0 ? (
            <More label={t("background.more")}>
              <ul>
                {background.resources.map((resource) => (
                  <li key={resource.id}>
                    <small>{tf(`resources.kinds.${resource.kind}`)}</small>
                    {resource.label}
                  </li>
                ))}
              </ul>
            </More>
          ) : null}
          {/* Leere Karte: der Weg steht schon im Kasten - kein zweiter Knopf zum selben Ziel (Durchsicht 30.11.2026). */}
          {background.place || background.industries.length > 0 || background.expertise.length > 0 ? (
          <div className="pc-foot">
            <span />
            <Link href={hrefs.background}>{t("edit")}</Link>
          </div>
          ) : null}
        </article>

        {/* 8 KURZPROFIL */}
        <article className="pc-card pc-s pc-s6" id="karte-kurzprofil" aria-labelledby="karte-kurzprofil-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.short}</span>
              <h3 id="karte-kurzprofil-titel">{t("short.title")}</h3>
              <span className="pc-tag">{shortProfile?.sharedInNetwork ? t("short.shared") : t("short.private")}</span>
            </div>
            {shortProfile && (shortProfile.tagline || shortProfile.seeks || shortProfile.offers) ? (
              <>
                {shortProfile.tagline ? <p className="pc-lead">{shortProfile.tagline}</p> : null}
                <ul className="pc-detail" style={{ padding: 0 }}>
                  {shortProfile.seeks ? (
                    <li>
                      <small>{t("short.seeks")}</small>
                      {shortProfile.seeks}
                    </li>
                  ) : null}
                  {shortProfile.offers ? (
                    <li>
                      <small>{t("short.offers")}</small>
                      {shortProfile.offers}
                    </li>
                  ) : null}
                </ul>
                <p className="pc-muted">{t("short.note")}</p>
              </>
            ) : (
              <div className="pc-empty">
                <p className="pc-muted">{t("short.empty")}</p>
                <Link href={hrefs.shortProfile}>{t("short.cta")}</Link>
              </div>
            )}
          </div>
          {/* Leere Karte: der Weg steht schon im Kasten - kein zweiter Knopf zum selben Ziel (Durchsicht 30.11.2026). */}
          {shortProfile && (shortProfile.tagline || shortProfile.seeks || shortProfile.offers) ? (
          <div className="pc-foot">
            <span />
            <Link href={hrefs.shortProfile}>{t("edit")}</Link>
          </div>
          ) : null}
        </article>

        {/* 9 EMOTIONALE KOMPETENZEN (seit 02.12.2026): nur fuer die Person selbst, in Worten, keine Stufe. Seit 03.12.2026 je Bereich ein Satz statt nur der haeufigsten Vorgehensweise. */}
        <article className="pc-card pc-i pc-s6" id="karte-emotional" aria-labelledby="karte-emotional-titel">
          <div className="pc-in">
            <div className="pc-head">
              <span className="pc-ico">{ICONS.direction}</span>
              <h3 id="karte-emotional-titel">{t("emotional.title")}</h3>
              <span className="pc-tag">{t("emotional.private")}</span>
              <span className="pc-tag pc-tag-beta">{t("emotional.beta")}</span>
            </div>
            {emotional.state === "done" ? (
              <>
                <p className="pc-muted">{t("emotional.lead")}</p>
                <EcGlanceList t={tEc} rows={emotional.glance} className="pc-ec-glance" />
              </>
            ) : (
              <div className="pc-empty">
                <p className="pc-muted">{emotional.state === "started" ? t("emotional.started") : t("emotional.empty")}</p>
                <Link href={hrefs.emotional}>{emotional.state === "started" ? t("emotional.continue") : t("emotional.cta")}</Link>
              </div>
            )}
          </div>
          {emotional.state === "done" ? (
            <div className="pc-foot">
              <span />
              <Link href={hrefs.emotional}>{t("emotional.open")}</Link>
            </div>
          ) : null}
        </article>
      </div>
    </div>
  );
}
