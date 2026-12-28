import { getRequestLocale as getDisplayLocale } from "@/i18n/getLocale";
import { getProductWorkstyle } from "@/features/reporting/workstyle/data";
import { IndividualWorkstyle } from "@/features/reporting/workstyle/IndividualWorkstyle";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AdvisorNotebook } from "@/features/advisor/AdvisorNotebook";
import { AdvisorDetailHeader } from "@/features/advisor/AdvisorDetailHeader";
import {
  getAdvisorFollowUpFor,
  getAdvisorNoteFor,
} from "@/features/advisor/notebookData";
import { getAdvisorPersonView } from "@/features/advisor/personViewData";
import { AccessStatePanel } from "@/features/access/AccessStatePanel";
import { personAccessView } from "@/features/access/accessStateModel";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/**
 * Ein begleitetes Profil - im freigegebenen Umfang.
 *
 * DIE SEITE ENTSCHEIDET NICHTS. Jeder Abschnitt ist da oder nicht, weil die
 * Datenbank ihn herausgegeben hat oder nicht (Migration 20261045120000). Eine
 * Seite, die erst alles lädt und dann entscheidet, was sie anzeigt, hätte die
 * Daten bereits geholt - ein Fehler in der Anzeige wäre dann eine Offenlegung.
 *
 * WAS NICHT FREIGEGEBEN IST, ERSCHEINT GAR NICHT - kein leerer Block, kein
 * "gesperrt"-Hinweis. Ein leerer Block würde aus einer fehlenden Freigabe eine
 * Aussage über den Menschen machen ("hat nichts vorzuweisen"), und ein
 * Schloss-Symbol wäre eine Aufforderung, danach zu fragen.
 *
 * UND ES STEHT DABEI, WAS DAS HIER IST: Selbstauskunft, kein Testergebnis.
 * Derselbe Satz wie auf dem eigenen Gesamtbild - hier ist er wichtiger, weil
 * ihn jemand liest, der über Menschen entscheidet.
 */
export default async function AdvisorPersonPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ saved?: string; error?: string; ansicht?: string }>;
}) {
  const displayLocale = await getDisplayLocale();
  const { userId } = await params;
  const query = await searchParams;
  const {
    data: { user },
  } = await getRequestUser();
  if (!user)
    redirect(`/login?next=${encodeURIComponent(`/advisor/person/${userId}`)}`);

  // Sich selbst begleitet niemand. Ohne diese Zeile kaeme die eigene Person
  // hier durch - die Freigabe-Abfrage unten sieht auch die EIGENEN Zeilen, die
  // Lesefunktionen geben ihr aber nichts heraus. Das Ergebnis waere eine
  // leere Seite ueber einen selbst statt des eigenen Gesamtbilds.
  if (userId === user.id) redirect("/me/profile");

  const client = await createClient();
  const anchor = { kind: "subject", id: userId } as const;
  const [view, note, followUp] = await Promise.all([
    getAdvisorPersonView(client, userId),
    getAdvisorNoteFor(client, anchor),
    getAdvisorFollowUpFor(client, anchor),
  ]);

  // Nichts freigegeben heisst: Diese Seite gibt es für diese Person nicht.
  // Phase 12C.1C: Ausser fuer den, der einmal Zugang hatte oder gerade anfragt -
  // er bekommt den Zustand erklaert (beendet, offen, Organisation), ohne Inhalte.
  // Massgeblich ist der WIRKSAME Zugang: Die Freigabezeilen allein sagen nichts
  // ueber eine ausgesetzte Organisation oder eine beendete Mitgliedschaft -
  // dort stand sonst eine leere Seite.
  const { data: accessState } = await client.rpc("get_advisor_person_access_state", {
    p_subject_user_id: userId,
  });
  if (view.grantedScopes.length === 0 || accessState !== "active") {
    const stateView = personAccessView(accessState);
    if (!stateView) notFound();
    const tAccess = await getTranslations("advisor.access");
    const key =
      stateView.messageKey === "ended" || stateView.messageKey === "pending"
        ? `person.${stateView.messageKey}`
        : stateView.messageKey;
    return (
      <AccessStatePanel
        eyebrow={tAccess("eyebrow")}
        title={tAccess(`${key}.title`)}
        body={tAccess(`${key}.body`)}
        actions={[
          { href: "/advisor/begleitung", label: tAccess("toPeople") },
          { href: "/advisor/dashboard", label: tAccess("toAdvisor") },
        ]}
      />
    );
  }

  const [t, tCapability, tDirection, tNote] = await Promise.all([
    getTranslations("advisor.personView"),
    getTranslations("capability"),
    getTranslations("direction.statements.facets"),
    getTranslations("report.instrumentNote"),
  ]);

  const workstyle = await getProductWorkstyle(client, userId);

  // Die Ansichten. Eine erscheint nur, wenn dahinter etwas freigegeben ist -
  // sonst gaebe es einen leeren Reiter, und ein leerer Reiter waere eine Aussage
  // ueber den Menschen. Die Notizen gehoeren dem Advisor und stehen immer da.
  const showAbout = Boolean(view.base) || Boolean(view.strengths?.length) || Boolean(view.direction?.length);
  const showCapability = Boolean(view.capability?.length);
  // Arbeitsweise heisst seit 28.12.2026 nur noch das aktuelle Arbeitsprofil (v5);
  // fruehere Fassungen (v1-Bericht, v2.1, Founder-Profil, Vorhaben v1) zeigt die Seite nicht mehr.
  const showWork = Boolean(workstyle);
  const available = [
    ...(showAbout ? (["ueber"] as const) : []),
    ...(showCapability ? (["faehigkeiten"] as const) : []),
    ...(showWork ? (["arbeitsweise"] as const) : []),
    "notizen" as const,
  ];
  // Nach dem Speichern einer Notiz (`saved`/`error`) landet man wieder bei den Notizen.
  const wanted = query.saved || query.error ? "notizen" : query.ansicht;
  const activeTab = (available as readonly string[]).includes(wanted ?? "") ? (wanted as (typeof available)[number]) : available[0];
  const tabHref = (key: string) => `/advisor/person/${userId}${key === available[0] ? "" : `?ansicht=${key}`}`;
  const tAdvisorArea = await getTranslations("advisor.area");
  const SCOPE_CHIPS: Record<string, string> = {
    base: "base",
    alignment_report: "alignmentReport",
    capability: "capability",
    capability_depth: "capabilityDepth",
    strengths: "strengths",
    direction: "direction",
  };
  const chips = view.grantedScopes.map((scope) => tAdvisorArea(`person.scopes.${SCOPE_CHIPS[scope] ?? scope}`));

  const aboutSection = (
    <>
      {view.base ? (
        <section className="mt-8 rounded-card border border-line bg-surface p-6">
          <h2 className="text-base font-semibold text-ink">
            {t("base")}
          </h2>
          {view.base.bio ? (
            <p className="mt-3 max-w-2xl text-body text-ink-soft">
              {view.base.bio}
            </p>
          ) : null}
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            {view.base.locationRegion ? (
              <div>
                <dt className="text-xs font-semibold text-muted">
                  {t("region")}
                </dt>
                <dd className="mt-1 text-small text-ink-soft">
                  {view.base.locationRegion}
                </dd>
              </div>
            ) : null}
            {view.base.expertise.length > 0 ? (
              <div>
                <dt className="text-xs font-semibold text-muted">
                  {t("expertise")}
                </dt>
                <dd className="mt-1 text-small text-ink-soft">
                  {view.base.expertise.join(" · ")}
                </dd>
              </div>
            ) : null}
          </dl>
        </section>
      ) : null}

      {view.strengths && view.strengths.length > 0 ? (
        <section className="mt-6 rounded-card border border-line bg-surface p-6">
          <h2 className="text-base font-semibold text-ink">
            {t("strengths")}
          </h2>
          <ul className="mt-4 space-y-3">
            {view.strengths.map((strength) => (
              <li key={strength.statement} className="text-body">
                <span className="font-medium text-ink">
                  {strength.statement}
                </span>
                {strength.selfFrequency ? (
                  <span className="ml-2 text-xs text-muted">
                    {t("self")}:{" "}
                    {tCapability(
                      `strengths.frequencies.${strength.selfFrequency}`,
                    )}
                    {strength.reflectedFrequency && strength.reflectedWho
                      ? ` · ${tCapability(`strengths.groups.${strength.reflectedWho}`)}: ${tCapability(
                          `strengths.frequencies.${strength.reflectedFrequency}`,
                        )}`
                      : ""}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {view.direction && view.direction.length > 0 ? (
        <section className="mt-6 rounded-card border border-line bg-surface p-6">
          <h2 className="text-base font-semibold text-ink">
            {t("direction")}
          </h2>
          <ul className="mt-4 space-y-2">
            {view.direction.map((entry) => (
              <li
                key={entry.statement}
                className="text-body text-ink"
              >
                <span className="text-xs text-muted">
                  {tDirection(entry.facet)}
                </span>
                <span className="mt-0.5 block">{entry.statement}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

    </>
  );
  const capabilitySection = (
    <>
      {view.capability && view.capability.length > 0 ? (
        <section className="mt-6 rounded-card border border-line bg-surface p-6">
          <h2 className="text-base font-semibold text-ink">
            {t("capability")}
          </h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {view.capability.map((entry) => (
              <li
                key={entry.areaId}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 text-small"
              >
                <span className="font-medium text-ink">
                  {tCapability(`areaLabels.${entry.areaId}`)}
                </span>
                {/* Stufe und Verantwortungswunsch nur, wenn auch die Tiefe
                    freigegeben ist - die Datenbank gibt sie sonst als null
                    heraus, und hier steht dann eben nichts. */}
                <span className="flex flex-wrap gap-x-3 text-muted">
                  {entry.applicationLevel !== null ? (
                    <span>
                      {tCapability(`levels.${entry.applicationLevel}`)}
                    </span>
                  ) : null}
                  {entry.ownershipWish ? (
                    <span className="text-ink-soft">
                      {tCapability(`ownershipWishes.${entry.ownershipWish}`)}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

    </>
  );
  const workSection = workstyle ? (
    <section className="mt-8">
      <h2 className="mb-5 text-xl font-semibold">{(await getTranslations("report.workstyle"))("individualTitle")}</h2>
      <IndividualWorkstyle locale={displayLocale}
        profile={workstyle}
        name={view.base?.displayName ?? "Founder"}
        perspective="other"
      />
    </section>
  ) : null;
  const noteSection = (
    <>
      {/* WAS DAS HIER IST - UND WAS NICHT. Auf dem eigenen Gesamtbild steht
          derselbe Satz; hier ist er wichtiger, weil ihn jemand liest, der
          ueber Menschen entscheidet. */}
      <section className="mt-8 rounded-card border border-line bg-page p-5 text-body text-ink-soft">
        <h2 className="text-small font-semibold text-ink">
          {tNote("title")}
        </h2>
        <ul className="mt-3 space-y-2">
          <li>{tNote("selfReport")}</li>
          <li>{tNote("notATest")}</li>
          <li>{tNote("purpose")}</li>
        </ul>
        <p className="mt-3 text-xs text-muted">{t("scopeNote")}</p>
      </section>

    </>
  );

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <AdvisorDetailHeader
        backLabel={tAdvisorArea("detail.back")}
        eyebrow={tAdvisorArea("person.eyebrow")}
        title={view.base?.displayName ?? t("unnamed")}
        subtitle={view.base?.headline ?? null}
        chips={chips}
        tabsLabel={tAdvisorArea("person.tabsLabel")}
        tabs={available.map((key) => ({ key, label: tAdvisorArea(`person.tabs.${key}`), href: tabHref(key), active: key === activeTab }))}
      />
      <p className="mt-5 max-w-3xl text-body text-muted">{t("intro")}</p>

      {activeTab === "ueber" ? aboutSection : null}
      {activeTab === "faehigkeiten" ? capabilitySection : null}
      {activeTab === "arbeitsweise" ? workSection : null}
      {activeTab === "notizen" ? (
        <>
      {/* DIE HANDAKTE GANZ UNTEN - nach allem, worueber sie handelt. Sie
          gehoert dem Advisor und war nie fuer die begleitete Person
          bestimmt. */}
      <AdvisorNotebook
        anchor={anchor}
        note={note}
        followUp={followUp}
        saved={query.saved}
        error={query.error}
      />
        </>
      ) : null}

      {/* WAS DAS HIER IST - UND WAS NICHT: unter jeder Ansicht. */}
      {noteSection}
    </main>
  );
}
