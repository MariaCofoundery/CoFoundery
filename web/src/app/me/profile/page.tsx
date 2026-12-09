import { getRequestLocale as getDisplayLocale } from "@/i18n/getLocale";
import { EC_FLOW_HREF, EC_REPORT_HREF } from "@/features/instruments/emotional/current";
import { getMyEmotionalCompetence } from "@/features/instruments/emotional/data";
import { ecPreviewGlance } from "@/features/reporting/emotional/model";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getProfileReadModel } from "@/features/reporting/profileReadModel";
// Die beiden Zahlen stehen seit dem 01.10.2026 neben der Seite: Die
// Druckfassung zeigt dieselbe Dichte, und zwei Zahlen fuer dieselbe
// Zusammenfassung laufen auseinander.
import { WorkMap } from "@/features/instruments/align/AlignMaps";
import { WorkProfileSynthesisView } from "@/features/instruments/align/WorkProfileSynthesisView";
import { ReportViewV21 } from "@/features/instruments/v21/ReportViewV21";
import { FounderProfileBase } from "@/features/reporting/FounderProfileBase";
import { getVentureSnapshot, type VentureSnapshot as VentureSnapshotData } from "@/features/reporting/ventureSnapshotData";
import type { ProfileVenture } from "@/features/reporting/profileVentures";
import type { AppLocale } from "@/i18n/config";
import { CoverageMap, CoverageRoles } from "@/features/reporting/CoverageMap";
import { InstrumentNote } from "@/features/reporting/InstrumentNote";
import { ProfileAvatar } from "@/features/profile/ProfileAvatar";
import { ProfileArchive } from "@/features/profile/ProfileArchive";
import { ProfilePdfChoice } from "@/features/reporting/ProfilePdfChoice";
import { ProfileCards } from "@/features/profile/ProfileCards";
import { loadBetaPageState } from "@/features/modules/ventureBeta/data";
import { betaCardBlocks, betaCardFacts } from "@/features/modules/ventureBeta/cardBlocks";
import { getOwnValues } from "@/features/values/valuesData";
import { getShortProfile } from "@/features/strengths/shortProfileData";
import { ProfileOverview, ProfileShareOverview, type OverviewWorkBar } from "@/features/reporting/ProfileOverview";
import { workDirectionBars } from "@/features/reporting/profileGlanceLines";
import { ProfileDetails } from "@/features/reporting/ProfileDetails";
import { ProfilePillar, type PillarTone } from "@/features/reporting/ProfilePillar";
import { SelfReportView } from "@/features/reporting/SelfReportView";
import { ProfileDeepenings } from "@/features/modules/ui/ProfileDeepenings";
import { getRequestLocale } from "@/i18n/getLocale";
import { CURRENT_WORKSTYLE_HREF } from "@/features/instruments/workstyle/current";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/**
 * „Das bist du" — eine Person, an einem Ort.
 *
 * GEWUENSCHT AM 21.09.2026: "Ein Accelerator hat mich jetzt gefragt nach dem
 * Einzeltest, und da haette ich gerne, dass man da eben auch so eine
 * Einzelauswertung hat fuer eine einzelne Person und nicht nur in
 * Kompatibilitaet mit einem anderen Founder."
 *
 * ES IST EINE ZUSAMMENSTELLUNG, KEIN NEUER SPEICHER. Die Seite liest sechs
 * vorhandene Quellen und schreibt nichts. Keine Kopie, keine zweite Wahrheit.
 *
 * ---------------------------------------------------------------------------
 * SIEBEN ABSCHNITTE - SEIT PHASE 1 (PROFIL), 17.10.2026
 * ---------------------------------------------------------------------------
 *
 * Vorher neun Abschnitte, und unter „Was du mitbringst" lagen vier davon fuer
 * EINE Frage (welche Bereiche, wie tief, was verantworten, wohin wachsen) -
 * dazu eine Deckungskarte, die nur zaehlte, wie viel ausgefuellt ist.
 * Gemeldet: zu textlastig, zu viele Wiederholungen, Nummern mit Spruengen.
 *
 *   TEIL I  - Wer du bist          1 Ueber dich
 *                                  2 Wie du arbeitest      (Kurzfassung)
 *                                  3 Deine Staerken
 *   TEIL II - Was du mitbringst    4 Was du mitbringst     (Capability Map + Ressourcen)
 *   TEIL III- Was dich antreibt    5 Was dich antreibt
 *                                  6 Deine Vorhaben        (nur Namen und Weg dorthin)
 *                                  7 Details & Methodik    (vollstaendiger Bericht,
 *                                                           Abdeckung, Archiv, Hinweis)
 *
 * DIE NUMMER ZAEHLT NUR, WAS ZU SEHEN IST. Vorher behielt ein ausgeblendeter
 * Abschnitt seinen Platz, und die Zaehlung sprang von 7 auf 9.
 *
 * ---------------------------------------------------------------------------
 * EINE ZUSAMMENFASSUNG, EIN AUFKLAPPER - NICHT MEHR
 * ---------------------------------------------------------------------------
 *
 * Je Abschnitt hoechstens ein `ProfileDetails`. Zwei verschachtelte Ebenen
 * haetten dasselbe Problem wie vorher die dreizehn weissen Kaesten: Man sieht
 * nicht, was offen ist und was nicht, und klappt am Ende alles auf.
 *
 * Wer sein eigenes Profil ansieht, will sehen, was herausgekommen ist; was er
 * selbst geantwortet hat, weiss er.
 *
 * ---------------------------------------------------------------------------
 * WAS SIE NICHT TUT
 * ---------------------------------------------------------------------------
 *
 *   Sie rechnet keine Gesamtzahl. Ein unvalidiertes Instrument, das eine Zahl
 *   je Person ausgibt, wird als Auswahlkriterium benutzt, sobald es existiert -
 *   und dann entscheidet diese Zahl darueber, wer in ein Programm kommt. Den
 *   Schaden traegt die Person. Aus demselben Grund ist die Grafik eine
 *   Deckungskarte und kein Netzdiagramm (siehe `founderProfileCoverage.ts`).
 *
 *   Sie zeigt keine Erzaehlungen. Ein Profil, das man weitergibt, gibt
 *   Faehigkeiten weiter, nicht die Geschichten aus dem Interview.
 *
 *   Sie mischt keine Venture-Angaben hinein. Die gelten fuer EIN Vorhaben und
 *   einen Zeitraum, das Profil fuer die Person. Unten steht ein Verweis und
 *   eine Begruendung - mehr nicht.
 *
 *   Sie behauptet nichts Ungebautes.
 *
 * SIE GIBT NICHTS FREI. `/me/*` ist die eigene Ansicht; wer sie weitergibt,
 * tut es selbst und bewusst, per Ausdruck oder PDF. Der Freigabeweg fuer
 * Advisors laeuft getrennt darueber, was die Person je Bereich erlaubt hat.
 */


/** Abschnitte unterhalb der Karten. Arbeitsweise, Faehigkeiten, Staerken, Hintergrund und Antrieb stehen als Karten oben und im Langbericht. */
type SectionId = "vorhaben" | "details";

export default async function FounderProfilePage({
  searchParams,
}: {
  searchParams?: Promise<{ vorhaben?: string | string[] }>;
}) {
  const locale = await getRequestLocale();
  const gewaehlt = (await searchParams)?.vorhaben;
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect("/login?next=/me/profile");

  const supabase = await createClient();

  // DIE DATEN LIEGEN WOANDERS - seit dem 01.10.2026 in `profileReadModel.ts`.
  // Diese Seite und die Druckfassung zeigen dasselbe Bild; zweimal geladen
  // hiesse, zwei Staende derselben Sache zu pflegen, und zwar lautlos.
  // Was nur von der Person abhaengt, startet neben dem Hauptmodell und nicht danach (07.12.2026): die Werte, das Kurzprofil, der fuenfte
  // Ich-Teil und der Text der Vorhaben-Karte. Fehlerverhalten unveraendert; `early` haengt nur einen Fang an, damit nichts Unbehandeltes bleibt.
  const early = <T,>(promise: Promise<T>) => {
    promise.catch(() => undefined);
    return promise;
  };
  const ownValuesPromise = early(getOwnValues(supabase));
  const shortProfilePromise = early(getShortProfile(supabase, user.id));
  // Fuenfter Ich-Teil: nur der eigene Stand (get_my_emotional_competence liefert nur die eigene Person).
  const ecStatePromise = early(getMyEmotionalCompetence().catch(() => null));
  const tBetaPromise = early(getTranslations("ventureBeta"));
  const [t, tCapability, , tNote, modell] = await Promise.all([
    getTranslations("profile.founderProfile"),
    getTranslations("capability"),
    getTranslations("direction.statements.facets"),
    getTranslations("report.instrumentNote"),
    getProfileReadModel(supabase, user.id, locale),
  ]);

  const {
    core,
    report,
    workstyleV04,
    workProfile,
    entries,
    directionStatements,
    strengths,
    confirmedResources,
    freshness,
    visibleVentures,
    photo,
    coverage,
    capabilityMap,
    handsOver,
  } = modell;

  const areaLabel = (areaId: string) => tCapability(`areaLabels.${areaId}`);

  /**
   * Ob der Aufklapper ueberhaupt etwas hinzufuegt.
   *
   * GEMELDET AM 01.10.2026: Bei wenig Inhalt zeigte er dieselben Saetze noch
   * einmal, nur mit der Herkunft daneben. Fuenf lange Saetze ein zweites Mal
   * zu lesen, um drei Woerter Herkunft zu finden, ist ein schlechter Tausch -
   * und es nimmt dem Aufklapper die Bedeutung: Wer einmal nachsieht und
   * dasselbe findet, klappt den naechsten nicht mehr auf.
   *
   * Die Herkunft an jeden Satz der Zusammenfassung zu haengen, waere die
   * andere Loesung und die schlechtere: Neben jeder Aussage gelesen, macht
   * sie aus Aussagen eine Liste von Fussnoten.
   *
   * Die Ressourcen behalten ihren Aufklapper, auch wenn er nichts hinzuzaehlt.
   * Dort stehen oben kurze Schlagworte in Gruppen und unten eine Liste mit
   * Art und Herkunft - zwei Darstellungen, nicht dieselbe zweimal. Sein Name
   * sagt das auch ("Woher diese Eintraege stammen").
   */
  const displayName = core?.display_name?.trim() || t("unnamed");
  const asOf = freshness
    ? t("head.asOf", {
        date: new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(freshness)),
      })
    : null;

  // Die Abschnitte einmal als Daten. Der Sprungbalken oben und die
  // Ueberschriften darunter duerfen nicht auseinanderlaufen.
  // SEIT 04.11.2026 IN DER REIHENFOLGE DES BERICHTS: Teil I Arbeitsweise, Teil II Bereiche, Staerken,
  // Hintergrund, Teil III Vorhaben und Antrieb, dann der Anhang.
  const sections: { id: SectionId; title: string }[] = [
    { id: "vorhaben", title: t("venture.title") },
    { id: "details", title: t("sections.details") },
  ];

  // Welche Abschnitte ueberhaupt erscheinen. Nur die Vorhaben duerfen ganz
  // entfallen - ohne Vorhaben gibt es nichts zu verlinken, und ein Leerzustand
  // waere eine Aufforderung, eines anzulegen. Alle anderen stehen immer und
  // tragen bei leerer Datenlage einen Hinweis mit einem Weg.
  const zeigt: Record<SectionId, boolean> = {
    // Phase 1.1: immer - ohne Antworten mit einem direkten Einstieg.
    vorhaben: true,
    details: true,
  };
  const sichtbar = sections.filter((section) => zeigt[section.id]);

  // "Abschnitt 4" - OHNE GESAMTZAHL. Siehe `ProfilePillar`: "4 von 9" war
  // als Position gemeint und wurde als Fortschritt gelesen.
  // GEZAEHLT WIRD NUR, WAS ZU SEHEN IST (Phase 1): Vorher behielt ein
  // ausgeblendeter Abschnitt seinen Platz, und die Nummern sprangen.
  const nummer = (id: SectionId) =>
    t("sections.step", {
      index: sichtbar.findIndex((section) => section.id === id) + 1,
    });
  const detailsHint = (count: number) => t("detailsHint", { count });
  const dateLabel = (value: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value));
  const ventureLabel = (venture: ProfileVenture) => {
    const label =
      venture.name ??
      (venture.createdAt ? t("ventures.unnamedDated", { date: dateLabel(venture.createdAt) }) : t("ventures.unnamed"));
    return venture.duplicateIndex ? `${label} (${venture.duplicateIndex})` : label;
  };

  // „SO WILLST DU GRÜNDEN" (Phase 1.1): EIN aktuelles Vorhaben - das gewaehlte,
  // sonst das zuletzt geaenderte. Archivierte kommen gar nicht vor
  // (`profileVentures`). Gelesen werden nur die EIGENEN Antworten dazu.
  const wahl = Array.isArray(gewaehlt) ? gewaehlt[0] : gewaehlt;
  const aktuellesVorhaben = visibleVentures.find((venture) => venture.id === wahl) ?? visibleVentures[0] ?? null;
  // Vorhaben-Stand der fruehen Antworten (v1) und der Beta: voneinander unabhaengig, daher gemeinsam.
  const keinSnapshot: VentureSnapshotData = { status: "none" };
  const [snapshot, betaState] = await Promise.all([
    aktuellesVorhaben
      ? getVentureSnapshot(supabase, user.id, aktuellesVorhaben.id, locale as AppLocale)
      : Promise.resolve(keinSnapshot),
    // Die Beta ist seit 12.11.2026 die einzige Fassung des Vorhaben-Abgleichs (`/founder-alignment/vorhaben` leitet dorthin): Was dort
    // eingetragen ist, steht auf der Karte. Nur wenn es dort nichts gibt, bleibt die Karte bei den früheren Antworten (v1) - ohne Vermischung.
    aktuellesVorhaben ? loadBetaPageState(supabase, user.id, aktuellesVorhaben.id) : Promise.resolve(null),
  ]);
  // Seit 07.12.2026 (Beta 2): Wer nur die frühere Fassung (Beta 1) abgegeben hat, sieht ihre unveränderten Antworten weiter - als
  // „frühere Fassung“ mit dem Hinweis auf die neuen Fragen, nie still als aktueller Stand. Die geänderten Fragen (Stunden) fehlen dort.
  const earlierRows = betaState?.takeoverSource === "beta1" ? betaState.takeover : null;
  const betaRows = betaState?.submitted?.answers ?? betaState?.draft?.answers ?? earlierRows ?? null;
  const tBeta = await tBetaPromise;
  const ventureBeta = betaRows
    ? {
        state: betaState?.submitted ? ("submitted" as const) : betaState?.draft ? ("draft" as const) : ("earlier" as const),
        blocks: betaCardBlocks(betaRows, (key, values) => (tBeta as unknown as (k: string, v?: Record<string, string>) => string)(key, values), locale as AppLocale),
        ...betaCardFacts(betaRows, locale as AppLocale),
      }
    : null;
  const fragebogenHref = aktuellesVorhaben
    ? `/founder-alignment/vorhaben/beta?venture=${encodeURIComponent(aktuellesVorhaben.id)}`
    : // Ohne Vorhaben (kein Team) gibt es keinen Fragebogen - die Seite lenkt sofort zurueck. Der Weg fuehrt zum Einladen.
      "/invite/new";

  // Fuer die Kartenuebersicht: die Werte (mit ihrer Team-Freigabe) und das Kurzprofil. Beides nur die eigenen Zeilen.
  const [ownValues, shortProfile, ecState] = await Promise.all([ownValuesPromise, shortProfilePromise, ecStatePromise]);
  const emotional = {
    state: ecState?.submitted ? ("done" as const) : ecState?.current ? ("started" as const) : ("open" as const),
    glance: ecState?.submitted ? ecPreviewGlance(ecState.submitted.answers) : [],
  };

  /**
   * Ein Abschnitt - oder nichts, wenn es dazu nichts zu zeigen gibt.
   *
   * Keine Augenbraue: Der Teil darueber sagt schon, worum es geht, und der
   * Titel steht direkt darunter. Zweimal dasselbe Wort liest sich wie ein
   * Fehler.
   *
   * `eigenerTitel = false` fuer den einen Abschnitt, dessen Name derselbe ist
   * wie der seines Teils ("Was dich antreibt"). Dort steht er einmal, oben,
   * und darunter nur noch die Nummer. Die Sprungmarke bleibt, weil sie am
   * Abschnitt haengt und nicht an der Ueberschrift.
   */
  const teil = (
    id: SectionId,
    tone: PillarTone,
    children: React.ReactNode,
    eigenerTitel = true
  ) =>
    zeigt[id] ? (
      <ProfilePillar
        key={id}
        id={id}
        tone={tone}
        step={nummer(id)}
        defaultOpen={id === "vorhaben"}
        title={eigenerTitel ? sections.find((section) => section.id === id)?.title ?? "" : null}
      >
        {children}
      </ProfilePillar>
    ) : null;

  // „Auf einen Blick" (Konzeptboard 31): nur, was die Person angegeben oder bestaetigt hat - nichts Neues gerechnet.
  const workBars: OverviewWorkBar[] = workDirectionBars(workstyleV04, await getDisplayLocale());
  const hasWorkProfile = Boolean(workstyleV04);
  const hasStrengths = strengths.length > 0;
  const hasDirection = directionStatements.length > 0;
  const regionLine = [core?.location_region?.trim() || null].filter(Boolean).join(" · ") || null;

  return (
    <main className="report-print-root mx-auto min-h-screen w-full max-w-6xl px-6 py-10 print:max-w-none print:px-0 print:py-0">
      {/* ------------------------------------------------------------------
          DER KOPF

          Name, Headline, Region - und der Stand. Der Stand kommt NICHT aus
          einem Fragebogen, sondern aus dem juengsten Zeitpunkt ueber alle
          Quellen, die diese Seite zeigt. Gibt es keinen, steht keiner da:
          Ein Datum, das nur die Haelfte der Quellen kennt, ist schlechter als
          keines - man sieht ihm nicht an, dass es die Haelfte ist.
          ------------------------------------------------------------------ */}
      <ProfileOverview
        displayName={displayName}
        headline={core?.headline?.trim() || null}
        regionLine={regionLine}
        asOf={asOf}
        avatar={
          photo.avatarId || photo.avatarUrl ? (
            <ProfileAvatar
              displayName={displayName}
              avatarId={photo.avatarId}
              imageUrl={photo.avatarUrl}
              alt=""
              className="h-[88px] w-[88px] shrink-0 rounded-full object-cover ring-2 ring-white/60"
            />
          ) : (
            <div aria-hidden="true" className="flex h-[88px] w-[88px] shrink-0 items-center justify-center rounded-full border-2 border-white/60 bg-white/20 text-[34px] font-semibold">
              {displayName.slice(0, 1).toUpperCase()}
            </div>
          )
        }
        heroExtra={
          <>
            {/* UEBER DICH steht im Kopf: Name, Headline und das Wichtigste ueber die Person sind eine Aussage.
                Geaendert wird es unter /profile?step=identity. Der Kopf wird mitgedruckt. */}
            <FounderProfileBase
              core={core}
              tone="onBrand"
              part="bio"
              copy={{
                title: null,
                region: t("base.region"),
                remoteMode: (mode) => tCapability(`remoteModes.${mode}`),
                expertise: t("base.expertise"),
                industries: t("base.industries"),
                linkedin: t("base.linkedin"),
                empty: t("base.empty"),
                completeHref: "/profile?step=identity",
                completeCta: t("base.completeCta"),
                moreLabel: t("base.more"),
                lessLabel: t("base.less"),
              }}
            />
          </>
        }
        done={{
          basis: Boolean(core?.display_name?.trim() && core?.headline?.trim()),
          work: hasWorkProfile,
          can: capabilityMap.counts.areas > 0,
          makes: hasStrengths && hasDirection,
          // Durchsicht 30.11.2026: erledigt erst mit abgegebenen Antworten - ein Team allein ist noch keine Sicht aufs Vorhaben.
          venture: ventureBeta?.state === "submitted" || snapshot.status === "submitted",
        }}
        hrefs={{
          basis: "/profile?step=identity",
          work: workstyleV04 ? "/me/profile/workstyle" : CURRENT_WORKSTYLE_HREF,
          can: "/profile?step=areas",
          strengths: "/profile/strengths-interview",
          direction: "/profile/direction",
          venture: fragebogenHref,
        }}
        hasStrengths={hasStrengths}
        hasDirection={hasDirection}
        strengthCount={strengths.length}
        capabilityMap={capabilityMap}
        areaLabel={areaLabel}
        familyLabel={(familyId) => tCapability(`families.${familyId}`)}
        strengths={strengths.slice(0, 3).map((strength) => strength.label ?? strength.statement)}
        direction={directionStatements.slice(0, 2).map((statement) => statement.statement)}
        workBars={workBars}
        hasWorkProfile={hasWorkProfile}
        ventureName={aktuellesVorhaben ? ventureLabel(aktuellesVorhaben) : null}
        hasVenture={Boolean(aktuellesVorhaben)}
        cards={
          <ProfileCards
            locale={locale as AppLocale}
            workstyle={workstyleV04}
            strengths={strengths}
            capabilityMap={capabilityMap}
            areaLabel={areaLabel}
            direction={directionStatements}
            snapshot={snapshot}
            ventureBeta={ventureBeta}
            ventureName={aktuellesVorhaben ? ventureLabel(aktuellesVorhaben) : null}
            values={ownValues.values}
            valuesShared={ownValues.sharedTeamIds.length > 0}
            background={{
              place: [core?.location_region?.trim() || null, core?.remote_mode ? tCapability(`remoteModes.${core.remote_mode}`) : null].filter(Boolean).join(" · ") || null,
              industries: (core?.industries ?? []).filter((entry: string) => entry.trim().length > 0),
              expertise: (core?.expertise ?? []).filter((entry: string) => entry.trim().length > 0),
              resources: confirmedResources,
            }}
            shortProfile={shortProfile}
            emotional={emotional}
            hrefs={{
              work: workstyleV04 ? "/me/profile/workstyle" : CURRENT_WORKSTYLE_HREF,
              strengths: strengths.length > 0 ? "/profile/strengths-interview" : "/profile/strengths-interview?neu=1",
              capability: "/profile?step=areas",
              venture: fragebogenHref,
              direction: "/profile/direction",
              values: "/me/profile/werte",
              background: "/profile?step=identity",
              shortProfile: "/profile/kurzprofil",
              emotional: emotional.state === "done" ? EC_REPORT_HREF : EC_FLOW_HREF,
            }}
          />
        }
      />


      {/* ------------------------------------------------------------------
          DER UEBERGANG (seit 04.11.2026): Bis hier die Kurzfassung, ab hier
          der ausfuehrliche Bericht - deutlich getrennt, mit einem Knopf, der
          dorthin springt. Nicht mitgedruckt.
          ------------------------------------------------------------------ */}
      <div className="no-print mt-8 flex items-center gap-4" aria-hidden="false">
        <span aria-hidden="true" className="h-px flex-1 bg-[#d8d5ea]" />
        <a
          href="#bericht"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#0b1f3a] px-5 text-[15px] font-semibold text-white shadow-[0_8px_20px_rgba(11,31,58,0.18)] hover:bg-[#13294a]"
        >
          {t("report.jump")}
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14" /><path d="M6 13l6 6 6-6" /></svg>
        </a>
        <span aria-hidden="true" className="h-px flex-1 bg-[#d8d5ea]" />
      </div>

      {/* ------------------------------------------------------------------
          DER AUSFUEHRLICHE BERICHT: eigener Kopf mit Stand und den Fassungen
          zum Weitergeben, links das Inhaltsverzeichnis, rechts das Blatt mit
          drei nummerierten Teilen und dem Anhang.
          ------------------------------------------------------------------ */}
      <section id="bericht" aria-labelledby="bericht-title" className="mt-10 scroll-mt-6">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <div className="flex min-w-0 items-center gap-4">
            <span aria-hidden="true" className="no-print flex h-[52px] w-[52px] flex-none items-center justify-center rounded-[16px] bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] text-white">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3h8l4 4v14H7z" /><path d="M15 3v4h4" /><path d="M10 12h6" /><path d="M10 16h6" /></svg>
            </span>
            <div className="min-w-0">
              <h2 id="bericht-title" className="mt-0.5 text-[28px] font-semibold tracking-tight text-[#0b1f3a]">{t("report.moreTitle")}</h2>
              <p className="mt-1 text-[15px] text-[#5f5e7a]">{asOf ?? ""}</p>
            </div>
          </div>
          {/* Zwei Fassungen zum Weitergeben - die Wahl steht weiter vor dem Klick. */}
          <div className="no-print">
            <ProfilePdfChoice
              copy={{
                title: t("print.chooseTitle"),
                shortTitle: t("print.badgeShort"),
                shortText: t("print.shortText"),
                fullTitle: t("print.badgeFull"),
                fullText: t("print.fullText"),
              }}
            />
          </div>
        </div>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">{t("report.moreIntro")}</p>

      <div className="mt-8 space-y-8">
      {/* DER LANGBERICHT: der ausfuehrliche Bericht liegt auf einer eigenen Seite (Kapitel, Fragen zum Nachdenken, PDF). Die frueheren Teile I bis III
          wiederholten die Karten oben und entfallen (Align aufraeumen, 28.11.2026). */}
      <section aria-labelledby="langbericht-cta-title" className="no-print rounded-[24px] border border-[#e4e2f0] bg-white p-6">
        <h3 id="langbericht-cta-title" className="text-xl font-semibold text-[#0b1f3a]">{t("report.longTitle")}</h3>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-700">{t("report.longText")}</p>
        <Link
          href="/me/profile/langbericht"
          className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[linear-gradient(120deg,#6d49e0,#0a80b8)] px-5 text-[15px] font-semibold text-white hover:opacity-90"
        >
          {t("report.long")}
        </Link>
        <Link href="/align/beispiel/ich" className="mt-4 ml-3 inline-flex min-h-11 items-center text-sm font-semibold text-violet-800 underline-offset-4 hover:underline">
          {t("report.example")}
        </Link>
      </section>

      {/* DER EINE BEFUND, DER MEHR SAGT ALS DIE ZEILEN: kann, gibt aber ab (frueher im Abschnitt Fähigkeiten). */}
      {handsOver.length > 0 ? (
        <section className="page-section rounded-2xl border border-slate-200/80 bg-white/95 p-6 print:rounded-none print:border-none">
          <h3 className="text-sm font-semibold text-slate-900">{tCapability("readout.findings.canButHandsOver.title")}</h3>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{tCapability("readout.findings.canButHandsOver.text")}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {handsOver.map((areaId) => (
              <li key={areaId} className="rounded-full bg-slate-50 px-3 py-1 text-sm text-slate-800">
                {areaLabel(areaId)}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {/* Die Rollen nach Faltin: was ins Team gehoert UND verantwortet
          werden soll. Eine Teamfrage - deshalb eingeklappt. */}
      <div className="mt-5">
        <ProfileDetails summary={t("bring.rolesSummary")} hint={null}>
          <CoverageRoles
            coverage={coverage}
            copy={{
              rolesTitle: t("coverage.rolesTitle"),
              rolesIntro: t("coverage.rolesIntro"),
              rolesNone: t("coverage.rolesNone"),
              rolesOpen: (count) => t("coverage.rolesOpen", { count }),
              rolesCaveat: t("coverage.rolesCaveat"),
              areaLabel,
            }}
          />
        </ProfileDetails>
      </div>
      {/* Vertiefungen am Arbeitsprofil: nur, wenn eine registriert ist, sonst weder Markup noch Abfrage. */}
      <ProfileDeepenings anchorModuleId="workstyle" userId={user.id} />

      {/* ------------------------------------------------------------------
          6 - SO WILLST DU GRÜNDEN (Phase 1.1)

          Die EIGENE Sicht auf EIN konkretes Vorhaben - jede beteiligte Person
          beantwortet das fuer sich; erst der Teamvergleich (im Team) stellt
          die Sichten nebeneinander. Deshalb hier: ein aktuelles Vorhaben (bei
          mehreren eine schlichte Auswahl statt Teamkarten), die eigenen
          Antworten als kurze Karten, und der Weg zur ausfuehrlichen
          Auswertung. Keine Teammitglieder, keine Antworten anderer.

          Kein Gesamtwert, kein Prozent, keine Rangfolge (`ventureSnapshotModel`).
          Und NICHT in der Druckfassung: Vorhabensangaben gelten fuer ein
          Vorhaben und einen Zeitraum, nicht fuer die Person.
          ------------------------------------------------------------------ */}
      <div>
        {teil(
          "vorhaben",
          "violet",
          <>
            <p className="max-w-3xl text-sm leading-7 text-slate-600">{t("venture.intro")}</p>
            {aktuellesVorhaben && visibleVentures.length > 1 ? (
              <form method="get" action="/me/profile#vorhaben" className="no-print mt-4 flex flex-wrap items-end gap-2">
                <label className="text-sm text-slate-700">
                  {t("venture.select")}
                  <select
                    name="vorhaben"
                    defaultValue={aktuellesVorhaben.id}
                    className="mt-1 block min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  >
                    {visibleVentures.map((venture) => (
                      <option key={venture.id} value={venture.id}>
                        {ventureLabel(venture)}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-700"
                >
                  {t("venture.show")}
                </button>
              </form>
            ) : aktuellesVorhaben ? (
              <p className="mt-3 text-sm text-slate-500">{t("venture.current", { name: ventureLabel(aktuellesVorhaben) })}</p>
            ) : null}

            {ventureBeta ? (
              <p className="no-print mt-4 flex flex-wrap gap-x-5">
                <Link href={fragebogenHref} className="inline-flex min-h-11 items-center text-sm font-medium text-slate-700 underline underline-offset-2">
                  {ventureBeta.state === "draft" ? t("venture.continue") : ventureBeta.state === "earlier" ? t("venture.extendedCta") : t("venture.allAnswers")}
                </Link>
              </p>
            ) : snapshot.status !== "none" && snapshot.cards.length > 0 ? (
              <>
                {snapshot.status === "draft" ? (
                  <p className="mt-3 text-xs leading-5 text-slate-500">{t("venture.draft")}</p>
                ) : null}
                <p className="no-print mt-4 flex flex-wrap gap-x-5">
                  <Link
                    href={`/founder-alignment/vorhaben/antworten?venture=${encodeURIComponent(aktuellesVorhaben!.id)}`}
                    className="inline-flex min-h-11 items-center text-sm font-medium text-slate-700 underline underline-offset-2"
                  >
                    {t("venture.allAnswers")}
                  </Link>
                  {snapshot.status === "draft" ? (
                    <Link
                      href={fragebogenHref}
                      className="inline-flex min-h-11 items-center text-sm font-medium text-slate-700 underline underline-offset-2"
                    >
                      {t("venture.restart")}
                    </Link>
                  ) : null}
                </p>
              </>
            ) : (
              <MissingSection
                title={aktuellesVorhaben ? t("venture.empty") : t("venture.noTeam")}
                text={aktuellesVorhaben ? t("venture.emptyText") : t("venture.noTeamText")}
                href={fragebogenHref}
                cta={aktuellesVorhaben ? t("venture.emptyCta") : t("venture.noTeamCta")}
              />
            )}
            {/* Phase C: Vorhaben-Vertiefungen nur hier, nie bei Person-Bereichen. */}
            <ProfileDeepenings
              anchorModuleId="venture_core"
              userId={user.id}
              ventureId={aktuellesVorhaben?.id ?? null}
            />
          </>
        )}
      </div>


      {/* ==================================================================
          ANHANG: wer was sieht, Details & Methodik, fruehere Fassungen
          ================================================================== */}
      <div className="mt-14 border-t-2 border-dashed border-[#e4e2f0] pt-8 print:border-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-500">{t("report.appendix")}</p>
        <div className="mt-4">
          <ProfileShareOverview />
        </div>
      {/* ------------------------------------------------------------------
          7 - DETAILS & METHODIK

          Was nicht weg soll, aber nicht ins aktuelle Bild gehoert: der
          vollstaendige Workstyle-Bericht, die Abdeckung nach Familien, das
          Archiv frueherer Auswertungen - und EIN Hinweis, was diese Seite ist.
          Vorher stand dieser Hinweis viermal auf der Seite.

          ARCHIV, NICHT VERRECHNET. Fruehere Fassungen messen nicht dasselbe;
          keine gemeinsame Skala, keine gemeinsame Karte. Alte Punktwerte oder
          Ampeln werden hier nicht neu eingebunden.
          ------------------------------------------------------------------ */}
      {teil(
        "details",
        "slate",
        <>
          <p className="max-w-3xl text-sm leading-7 text-slate-600">{t("details.intro")}</p>
          <div className="mt-4 space-y-3">
            {/* Durchsicht 30.11.2026: Der vollstaendige Arbeitsweise-Bericht steht nicht mehr eingebettet hier. Er hat seine eigene Seite
                (/me/profile/workstyle, ueber die Karte oben) und ein Kapitel im Langbericht - viermal dasselbe auf einer Seite war zu viel. */}
            {entries.length > 0 ? (
              <ProfileDetails summary={t("details.coverage")} hint={null}>
                <CoverageMap
                  coverage={coverage}
                  copy={{
                    title: t("coverage.title"),
                    intro: t("coverage.intro"),
                    familyLabel: (familyId) => tCapability(`families.${familyId}`),
                    stateLabel: (state) => t(`coverage.states.${state}`),
                    familyCount: (entered, total) => t("coverage.familyCount", { entered, total }),
                    familyUnspoken: t("coverage.familyUnspoken"),
                    basis: t("coverage.basis"),
                  }}
                />
              </ProfileDetails>
            ) : null}

            {/* Phase 10: Das fruehere Arbeitsprofil (founder-profile-v1) nur
                noch datiert zum Nachlesen - im Archiv, nie ein Ersatz fuer
                den aktuellen Bericht. */}
            {workProfile && (
              <ProfileDetails
                summary={`${t("historicalWorkProfile.title")} — ${t("historicalWorkProfile.dated", {
                  date: workProfile.submittedAt
                    ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
                        new Date(workProfile.submittedAt)
                      )
                    : "—",
                })}`}
                hint={null}
              >
              <section className="page-section rounded-2xl border border-slate-200/80 bg-white/95 p-6 print:rounded-none print:border-none print:px-0">
                <p className="max-w-3xl text-sm leading-7 text-slate-700">
                  {t("historicalWorkProfile.text")}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {t("workProfile.answered", {
                    answered: workProfile.answered,
                    of: workProfile.of,
                  })}
                </p>

                <div className="mt-5">
                  <WorkMap sections={workProfile.sections} />
                </div>

                <div className="mt-5">
                  <WorkProfileSynthesisView sections={workProfile.sections} heading="h3" />
                </div>

                <div className="mt-4">
                  <div>
                    <ReportViewV21
                      sections={workProfile.sections}
                      orphans={workProfile.orphans}
                      marked={workProfile.marked}
                    />
                  </div>
                </div>
              </section>
              </ProfileDetails>
            )}

            {/* DER ALTBESTAND - IM ARCHIV, ZUGEKLAPPT, DATIERT. Nur fuer
                Menschen, die den frueheren Bogen tatsaechlich abgegeben haben;
                er wird NICHT mit dem neuen verrechnet. */}
            {report ? (
              <ProfileDetails
                summary={`${t("legacyReport.title")} — ${t("legacyReport.dated", {
                  date: report.createdAt
                    ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
                        new Date(report.createdAt)
                      )
                    : "—",
                })}`}
                hint={null}
              >
                <p className="max-w-3xl text-sm leading-6 text-slate-500">
                  {t("legacyReport.text")}
                </p>
                <div className="mt-4">
                  <SelfReportView report={report} density="summary" detailsHint={detailsHint} legacy />
                </div>
              </ProfileDetails>
            ) : null}

            {/* Fruehere Auswertungen und Fassungen (bis 04.11.2026 auf der Startseite). */}
            <ProfileArchive
              client={supabase}
              userId={user.id}
              hasSubmittedBase={Boolean(report)}
              hasSubmittedValues={report?.valuesModuleStatus === "completed"}
              locale={locale}
            />
          </div>

          {/* UEBER DIESE AUSWERTUNG - EINMAL. Die vier Einschraenkungen bleiben
              (kein validiertes Testverfahren, kein Normvergleich,
              Momentaufnahme, nicht fuer Auswahlentscheidungen), dazu „keine
              Erfolgsprognose". Mitgedruckt: In der weitergegebenen Fassung
              sind diese Saetze am wichtigsten. DATIERT DIE SEITE. */}
          <InstrumentNote
            copy={{
              title: tNote("title"),
              selfReport: tNote("selfReport"),
              notATest: tNote("notATest"),
              snapshot: tNote("snapshot"),
              purpose: tNote("purpose"),
              extra: t("whatThisIs.noPrediction"),
              dated: freshness
                ? tNote("dated", {
                    date: new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
                      new Date(freshness)
                    ),
                  })
                : null,
            }}
          />
          <p className="no-print mt-3 text-xs leading-5 text-slate-500">{t("whatThisIs.private")}</p>
        </>
      )}
      </div>
      </div>
      </section>
    </main>
  );
}

/**
 * Was fehlt, und wie es entsteht.
 *
 * Ein Profil, dem ohne Hinweis ein Drittel fehlt, sieht aus wie ein
 * vollstaendiges Profil einer Person, ueber die es wenig zu sagen gibt.
 *
 * ES SIEHT NICHT WIE EIN FEHLER AUS. Gestrichelter Rahmen, kein Rot, kein
 * Warnzeichen - und genau ein Weg weiter. Was hier fehlt, fehlt nicht am
 * Menschen.
 *
 * Beim Drucken verschwindet der Hinweis (`no-print`): Im weitergegebenen
 * Profil waere er eine Aufforderung an die falsche Person.
 */
function MissingSection({
  title,
  text,
  href,
  cta,
  secondary,
}: {
  title: string;
  text?: string;
  href: string;
  cta: string;
  /** Ein zweiter, gleichwertig echter Weg - nur wo es ihn wirklich gibt (Phase 1.1: Staerken-Interview). */
  secondary?: { href: string; cta: string };
}) {
  return (
    <section className="no-print rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-6">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      {text ? <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-600">{text}</p> : null}
      {/* EINE KLARE AKTION (Phase 1): vorher ein grauer Rahmenknopf, der wie
          ein Nebenlink aussah. Kein Warnton - was hier fehlt, fehlt nicht am
          Menschen. */}
      <a
        href={href}
        className="mt-4 inline-flex min-h-11 items-center rounded-full bg-slate-900 px-5 text-sm font-medium text-white hover:bg-slate-800"
      >
        {cta}
      </a>
      {secondary ? (
        <a
          href={secondary.href}
          className="ml-3 mt-4 inline-flex min-h-11 items-center rounded-full border border-slate-300 bg-white px-5 text-sm font-medium text-slate-800 hover:border-slate-400"
        >
          {secondary.cta}
        </a>
      ) : null}
    </section>
  );
}
