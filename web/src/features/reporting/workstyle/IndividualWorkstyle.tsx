import type { AppLocale } from "@/i18n/config";
import { reportText, workstyleAreas } from "./display";
import { WorkstyleGlance } from "@/features/reporting/workstyle/WorkstyleGlance";
import { validProductProfile, type ProductProfile } from "@/features/reporting/workstyle/model";
import { glanceSentence, individualNarratives, questionForYou } from "@/features/reporting/workstyle/narrative";
import { WorkstyleSignature } from "@/features/reporting/workstyle/WorkstyleSignature";
import "@/features/reporting/workstyle/report.css";

/**
 * Der Einzelreport (workstyle-report/1.0.0).
 *
 * Align-Berichte (11/2026) - schlanke Fassung, jede Aussage einmal:
 * 1. Kopf mit kurzer Einfuehrung
 * 2. Deine Arbeitsweise auf einen Blick: sechs Kacheln mit allen Situations-Punkten; "Mehr dazu" je Bereich
 *    (Beschreibung, Fuers Team, Situationen im Einzelnen). Bereiche mit zu wenigen Antworten bekommen keine Beschreibung.
 * 3. "Was das bedeuten kann" (aufklappbar)
 * 4. "Eine Frage fuer dich" (genau eine)
 * 5. "Was der Bericht aussagt und was nicht"
 * 6. Anhang mit allen Antworten (eingeklappt; Druck nur in `full`)
 *
 * Seit Phase 10B keine Alltagsableitungen ueber die Situationen hinaus und
 * keine Saetze ueber Wirkung auf andere - das misst die Selbstauskunft nicht.
 * Jede Aussage traegt `data-claim` (interne Regel-ID, siehe narrative.ts).
 */
export function IndividualWorkstyle({
  profile,
  name: suppliedName,
  locale = "de",
  full = false,
  perspective = "self",
  sheet = false,
}: {
  profile: ProductProfile;
  name?: string;
  locale?: AppLocale;
  full?: boolean;
  /** "other": eine freigegebene Ansicht fuer jemand anderen (Advisor). */
  perspective?: "self" | "other";
  /** Eigenes weisses Berichtsblatt - nur auf der eigenen Berichtsseite, nicht eingebettet. */
  sheet?: boolean;
}) {
  if (!validProductProfile(profile)) return null;
  const name = suppliedName ?? reportText(locale, "Du", "You");
  const narratives = individualNarratives(profile, locale).map(entry => ({...entry, area: workstyleAreas(locale).find(a => a.key === entry.area.key)!}));
  const question = questionForYou(profile, locale);
  const other = perspective === "other";
  return (
    <div className={`ws-report ${sheet ? "rp-sheet" : "space-y-10"} ${full ? "ws-print-full" : ""}`} lang={locale}>
      <header className="rp-cover">
        <div>
          <p className="rp-eyebrow">{other ? reportText(locale, "Arbeitsweise", "Workstyle") : reportText(locale, "Dein Gründerprofil · Arbeitsweise", "Your founder profile · workstyle")}</p>
          <h2 className="rp-title">{other ? reportText(locale, "So arbeitet diese Person", "How this person works") : reportText(locale, "So arbeitest du", "How you work")}</h2>
        </div>
        <svg className="rp-cover-deco" viewBox="0 0 220 120" aria-hidden="true">
          <circle cx="110" cy="60" r="46" className="ca" />
          <circle cx="110" cy="60" r="3.5" className="fa" />
          <path d="M10 112 H210" className="ln" />
        </svg>
        <p className="rp-lead" style={{ fontSize: 18 }}>
          {other
            ? locale === "en" ? `This report describes how ${name} approaches everyday work situations, based on their own responses. The descriptions address ${name} directly.` : `So geht ${name} in typischen Situationen des Gründeralltags vor – nach eigenen Antworten. Die Beschreibungen sind an ${name} gerichtet formuliert.`
            : reportText(locale, "So gehst du in typischen Situationen des Gründeralltags vor – nach deinen eigenen Antworten. Kein Test mit richtig oder falsch, sondern ein Bild, über das du nachdenken und sprechen kannst.", "This report describes how you approach everyday situations, based on your own responses. There are no right or wrong answers. Use it to reflect and start a conversation.")}
        </p>
      </header>

      <WorkstyleGlance
        locale={locale}
        people={[{ id: profile.person_id, name, profile }]}
        title={other ? reportText(locale, "Arbeitsweise auf einen Blick", "Workstyle at a glance") : reportText(locale, "Deine Arbeitsweise auf einen Blick", "Your workstyle at a glance")}
        columns={3}
        hideNote
        details={Object.fromEntries(
          narratives
            .filter(({ narrative: n }) => n.pattern.kind !== "insufficient")
            .map(({ area, narrative: n }) => [
              area.key,
              <div key={area.key} className="rp-more-body" data-claim={n.claim}>
                {n.core !== glanceSentence(profile, area.key, locale) && <p>{n.core}</p>}
                {n.exception && <p>{n.exception}</p>}
                {n.note && <p className="rp-sit-q" style={{ color: "var(--rp-mut)" }}>{n.note}</p>}
                {!other && n.teamHint && (
                  <p>
                    <b>{reportText(locale, "Fürs Team: ", "For your team: ")}</b>
                    {n.teamHint}
                  </p>
                )}
                {n.situations.length > 0 && (
                  <div className="rp-sit">
                    <p className="rp-sit-title">{reportText(locale, "Die Situationen im Einzelnen", "The situations in detail")}</p>
                    {n.situations.map((sit) => (
                      <div key={sit.label} className="rp-sit-row">
                        <p className="rp-sit-q"><b>{sit.label}:</b> {sit.items.join("; ")}</p>
                      </div>
                    ))}
                  </div>
                )}
                {n.itemNotes.length > 0 && (
                  <ul className="rp-sit-row" style={{ listStyle: "disc", paddingLeft: 18, margin: 0, font: "13px/1.5 var(--rp-sans)", color: "var(--rp-ink2)" }}>
                    {n.itemNotes.map((note) => (
                      <li key={note.claim} data-claim={note.claim}>
                        {note.text}
                      </li>
                    ))}
                  </ul>
                )}
                {n.missing > 0 && (
                  <p className="rp-sit-q" style={{ color: "var(--rp-mut)" }}>
                    {locale === "en" ? `${n.missing} ${n.missing === 1 ? "situation has" : "situations have"} the response “I cannot assess this yet”. These are not included here.` : <>Bei {n.missing === 1 ? "einer Situation" : `${n.missing} Situationen`} {n.missing === 1 ? "steht" : "stehen"} „Kann ich noch nicht einschätzen“ – sie zählen hier nicht mit.</>}
                  </p>
                )}
              </div>,
            ]),
        )}
      />

      <details className="ws-details rp-how">
        <summary>{reportText(locale, "Was das bedeuten kann", "What this can mean")}</summary>
        <p>
          {reportText(
            locale,
            "Jeder Punkt ist eine Situation aus dem Fragebogen. Liegen die Punkte beieinander, geht deine Richtung durchgehend dorthin; liegen sie verstreut, kommt es auf die Situation an. Links und rechts sind gleichwertig. Unter „Mehr dazu“ steht je Bereich, was das für dich und für ein Team heißen kann.",
            "Each dot is one situation from the questionnaire. When the dots sit together, your direction is consistent; when they are spread out, it depends on the situation. Neither end is better. Under “More” you find what each area can mean for you and for a team.",
          )}
        </p>
      </details>

      {question && (
        <section aria-labelledby="ws-question-title" className="ws-text-card rp-todo" data-claim={question.claim}>
          <h2 id="ws-question-title" className="rp-todo-label">
            {other ? reportText(locale, "Eine Frage zum Weiterdenken", "A question to reflect on") : reportText(locale, "Eine Frage für dich", "A question to reflect on")}
          </h2>
          <p>{question.question}</p>
        </section>
      )}

      <section aria-labelledby="ws-method-title" className="ws-text-card">
        <h2 id="ws-method-title" className="rp-label">{reportText(locale, "Was der Bericht aussagt und was nicht", "What this report says and what it does not")}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          {other
            ? locale === "en" ? `Everything here comes from ${name}’s responses to specific work situations.` : `Alles hier stammt aus den Antworten von ${name} zu konkreten Arbeitssituationen.`
            : reportText(locale, "Alles hier stammt aus deinen eigenen Antworten zu konkreten Arbeitssituationen.", "Everything here comes from your own responses to specific work situations.")}{" "}
          {reportText(locale, "Es beschreibt, wie in diesen Situationen typischerweise vorgegangen wird – keine Persönlichkeit, keine Eignung und keine Rangfolge. Das Instrument ist noch in Entwicklung und nicht validiert.", "It describes typical approaches in these situations, not personality or suitability, and does not rank people. The instrument is still in development and has not been validated.")}{" "}
          {other
            ? reportText(locale, "Wie dieses Vorgehen bei anderen ankommt, misst der Bericht nicht.", "This report does not measure how other people experience this approach.")
            : reportText(locale, "Wie dein Vorgehen bei anderen ankommt, misst der Bericht nicht – das lässt sich nur im Gespräch herausfinden.", "This report does not measure how other people experience your approach. That is something to explore in a conversation.")}
        </p>
      </section>

      <details className="ws-appendix rp-how" open={full}>
        <summary>{reportText(locale, "Alle Antworten im Detail", "All responses in detail")}</summary>
        <div className="mt-5">
          <WorkstyleSignature locale={locale} people={[{ id: profile.person_id, name, profile }]} />
        </div>
      </details>
    </div>
  );
}
