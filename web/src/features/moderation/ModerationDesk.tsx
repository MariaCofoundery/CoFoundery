import { getTranslations } from "next-intl/server";
import {
  closeReportAction,
  confirmModerationActionAction,
  createModerationActionAction,
  decideAppealAction,
  liftModerationActionAction,
  rejectModerationActionAction,
} from "@/features/moderation/deskActions";
import type { DeskAction, DeskReport, PersonBrief } from "@/features/moderation/deskData";
import { ACTION_LEVELS, MODERATOR_KINDS, type ActionKind, type DeskView } from "@/features/moderation/deskModel";
import { button, CARD, chip, FIELD, FIELD_HINT, FIELD_LABEL } from "@/features/ui/design";
import { UserText } from "@/features/ui/UserText";

/**
 * Bausteine der Moderationsseite (Etappe 2, Schritt 2). Arbeitsflaeche, ruhig: keine Markenflaeche, Zustaende als Chip,
 * akute Meldungen als einziges Warnsignal. Die Kurzsicht einer Person zeigt nur, was zum Einordnen noetig ist - kein
 * Profil, keine Nachrichtenverlaeufe, keine Bewertung.
 */

export function berlinDay(value: string | null, locale: string) {
  if (!value) return "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Berlin" }).format(date);
}

function tomorrowBerlin() {
  const now = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(now);
}

async function PersonLine({ label, person, locale }: { label: string; person: PersonBrief | null; locale: string }) {
  const t = await getTranslations("moderation.desk");
  if (!person) {
    return (
      <div>
        <dt className={FIELD_LABEL}>{label}</dt>
        <dd className="mt-1 text-small text-muted">{t("personGone")}</dd>
      </div>
    );
  }
  const facts = [
    person.roles.filter((role) => role === "founder" || role === "advisor").map((role) => t(`roles.${role}`)).join(", "),
    person.tier && person.tier > 1 ? t("tier", { tier: person.tier }) : "",
    person.memberSince ? t("since", { date: berlinDay(person.memberSince, locale) }) : "",
    t("reportsAgainst", { count: person.reportsAgainst }),
    t("actionsCount", { count: person.actions }),
  ].filter(Boolean);
  return (
    <div>
      <dt className={FIELD_LABEL}>{label}</dt>
      <dd className="mt-1">
        <span className="text-body font-semibold text-ink">{person.name || t("noName")}</span>
        {person.restricted ? <span className={`ml-2 ${chip("alert")}`}>{t("restricted")}</span> : null}
        <span className="block text-small text-muted">{facts.join(" · ")}</span>
      </dd>
    </div>
  );
}

export async function ReportCard({ report, view, isAdmin, locale }: { report: DeskReport; view: DeskView; isAdmin: boolean; locale: string }) {
  const [t, tReasons] = await Promise.all([getTranslations("moderation.desk"), getTranslations("moderation.safety.report.reasons")]);
  const category = ["demeaning", "harassment", "threat", "misleading", "spam", "other"].includes(report.category) ? tReasons(report.category) : report.category;
  const isMessage = report.targetKind === "network_message" || report.targetKind === "org_chat_message" || report.targetKind === "package_feedback";
  const kinds = (isAdmin ? (Object.keys(ACTION_LEVELS) as ActionKind[]) : MODERATOR_KINDS).filter((kind) => kind !== "hide" || (isMessage && report.content !== null && !report.contentHidden));
  return (
    <article className={`${CARD} min-w-0 [overflow-wrap:anywhere]`}>
      <header className="flex flex-wrap items-center gap-2">
        {report.acute ? <span className={chip("alert")}>{t("acute")}</span> : null}
        <h2 className="text-heading font-semibold text-ink">{category}</h2>
        <span className={chip("neutral")}>{t(`targets.${report.targetKind}`)}</span>
        {report.source === "legacy" ? <span className={chip("neutral")}>{t("legacy")}</span> : null}
        {report.outcome ? <span className={chip(report.outcome === "action" ? "ok" : "neutral")}>{t(`outcomes.${report.outcome}`)}</span> : null}
      </header>
      <p className="mt-1 text-small text-muted">
        {t("reportedAt", { date: berlinDay(report.createdAt, locale) })}
        {report.closedAt ? ` · ${t("closedAt", { date: berlinDay(report.closedAt, locale) })}` : ""}
      </p>

      {isMessage ? (
        <div className="mt-4">
          <p className={FIELD_LABEL}>
            {t("content")}
            {report.contentHidden ? <span className={`ml-2 ${chip("wait")}`}>{t("contentHidden")}</span> : null}
          </p>
          {report.content ? (
            <blockquote className="mt-1 whitespace-pre-wrap rounded-control border-l-4 border-line bg-page px-3 py-2 text-body text-ink-soft">
              <UserText text={report.content} />
            </blockquote>
          ) : (
            <p className="mt-1 text-small text-muted">{t("contentGone")}</p>
          )}
        </div>
      ) : null}

      <div className="mt-4">
        <p className={FIELD_LABEL}>{t("comment")}</p>
        <p className="mt-1 whitespace-pre-wrap text-body text-ink-soft">{report.comment ? <UserText text={report.comment} /> : t("noComment")}</p>
      </div>

      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        <PersonLine label={t("reported")} person={report.reported} locale={locale} />
        <PersonLine label={t("reporter")} person={report.reporter} locale={locale} />
      </dl>

      {report.status === "open" ? (
        <div className="mt-5 grid gap-4 border-t border-line pt-4">
          <div className="flex flex-wrap gap-2">
            {(["no_action", "action"] as const).map((outcome) => (
              <form key={outcome} action={closeReportAction}>
                <input type="hidden" name="view" value={view} />
                <input type="hidden" name="source" value={report.source} />
                <input type="hidden" name="reportId" value={report.id} />
                <input type="hidden" name="outcome" value={outcome} />
                <button type="submit" className={button("secondary", "sm")}>
                  {outcome === "action" ? t("closeAction") : t("closeNoAction")}
                </button>
              </form>
            ))}
          </div>
          {report.reported ? (
            <details>
              <summary className={`${button("quiet", "sm")} cursor-pointer`}>{t("act")}</summary>
              <form action={createModerationActionAction} className="mt-3 grid gap-4 rounded-card border border-line p-4">
                <input type="hidden" name="view" value={view} />
                <input type="hidden" name="source" value={report.source} />
                <input type="hidden" name="reportId" value={report.id} />
                <input type="hidden" name="userId" value={report.reported.userId} />
                {isMessage && report.targetId ? (
                  <>
                    <input type="hidden" name="targetKind" value={report.targetKind} />
                    <input type="hidden" name="targetId" value={report.targetId} />
                  </>
                ) : null}
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("kindLabel")}</span>
                  <select name="kind" required className={FIELD} defaultValue="notice">
                    {kinds.map((kind) => (
                      <option key={kind} value={kind}>
                        {t(`kinds.${kind}`)}
                      </option>
                    ))}
                  </select>
                  <span className={FIELD_HINT}>{isAdmin ? t("kindsHint") : isMessage ? "" : t("hideOnlyMessages")}</span>
                </label>
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("messageLabel")}</span>
                  <textarea name="message" rows={4} maxLength={1200} className={FIELD} />
                  <span className={FIELD_HINT}>{t("messageHint")}</span>
                </label>
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("reasonLabel")}</span>
                  <textarea name="reason" rows={2} required minLength={10} maxLength={1000} className={FIELD} />
                  <span className={FIELD_HINT}>{t("reasonHint")}</span>
                </label>
                {isAdmin ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="grid gap-1.5">
                      <span className={FIELD_LABEL}>{t("endsLabel")}</span>
                      <input type="date" name="endsOn" min={tomorrowBerlin()} className={FIELD} />
                    </label>
                    <label className="grid gap-1.5">
                      <span className={FIELD_LABEL}>{t("demoteLabel")}</span>
                      <select name="demoteTo" className={FIELD} defaultValue="">
                        <option value="" />
                        <option value="1">{t("demoteOptions.1")}</option>
                        <option value="2">{t("demoteOptions.2")}</option>
                      </select>
                    </label>
                    <label className="flex items-start gap-2 sm:col-span-2">
                      <input type="checkbox" name="acute" className="mt-1" />
                      <span className="text-small text-ink-soft">{t("acuteLabel")}</span>
                    </label>
                  </div>
                ) : null}
                <label className="flex items-start gap-2">
                  <input type="checkbox" name="closeReport" defaultChecked className="mt-1" />
                  <span className="text-small text-ink-soft">{t("closeReportLabel")}</span>
                </label>
                <button type="submit" className={button("primary", "md", "w-fit")}>
                  {t("submit")}
                </button>
              </form>
            </details>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export async function ActionCard({ action, isAdmin, locale }: { action: DeskAction; isAdmin: boolean; locale: string }) {
  const t = await getTranslations("moderation.desk");
  const fourEyes = action.kind === "suspension" || action.kind === "exclusion";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
  const hearingRunning = !action.acute && action.hearingUntil !== null && action.hearingUntil >= today && !action.statement;
  const canDecideProposal = action.status === "proposed" && (isAdmin || fourEyes);
  const canLift = action.status === "active" && (isAdmin || action.level <= 2);
  const openAppeal = action.appeal && action.appeal.outcome === null;
  return (
    <article className={`${CARD} min-w-0 [overflow-wrap:anywhere]`}>
      <header className="flex flex-wrap items-center gap-2">
        {action.acute ? <span className={chip("alert")}>{t("acute")}</span> : null}
        <h3 className="text-heading font-semibold text-ink">{t(`kindsShort.${action.kind}`)}</h3>
        <span className={chip(action.status === "active" ? "wait" : action.status === "proposed" ? "action" : "neutral")}>{t(`status.${action.status}`)}</span>
        {action.endsAt ? <span className="text-small text-muted">{t("endsAt", { date: berlinDay(action.endsAt, locale) })}</span> : null}
      </header>
      <p className="mt-1 text-small text-muted">
        {t("byLine", { name: action.createdByMe ? t("byMe") : action.createdByName || t("noName"), date: berlinDay(action.createdAt, locale) })}
        {action.confirmedByName ? ` · ${t("confirmedBy", { name: action.confirmedByName })}` : ""}
        {action.status === "proposed"
          ? ` · ${action.acute ? t("noHearing") : hearingRunning ? t("hearingUntil", { date: berlinDay(action.hearingUntil, locale) }) : t("hearingOver")}`
          : ""}
      </p>
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        <PersonLine label={t("reported")} person={action.person} locale={locale} />
        <div>
          <dt className={FIELD_LABEL}>{t("reason")}</dt>
          <dd className="mt-1 whitespace-pre-wrap text-small text-ink-soft">{action.reason}</dd>
        </div>
      </dl>
      {action.message ? (
        <div className="mt-4">
          <p className={FIELD_LABEL}>{t("message")}</p>
          <p className="mt-1 whitespace-pre-wrap text-small text-ink-soft">{action.message}</p>
        </div>
      ) : null}
      {action.level >= 3 ? (
        <div className="mt-4">
          <p className={FIELD_LABEL}>{t("statement")}</p>
          <p className="mt-1 whitespace-pre-wrap text-small text-ink-soft">{action.statement ? <UserText text={action.statement} /> : t("noStatement")}</p>
        </div>
      ) : null}
      {action.appeal ? (
        <div className="mt-4">
          <p className={FIELD_LABEL}>{t("appeal")}</p>
          <p className="mt-1 whitespace-pre-wrap text-small text-ink-soft">
            <UserText text={action.appeal.appeal} />
          </p>
          {action.appeal.outcome ? (
            <p className="mt-1 text-small text-muted">{t("appealDecided", { outcome: t(`appealOutcomes.${action.appeal.outcome}`) })}</p>
          ) : null}
        </div>
      ) : null}

      {canDecideProposal ? (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          {fourEyes && action.createdByMe ? (
            <p className="text-small text-muted">{t("confirmSecondPerson")}</p>
          ) : (
            <form action={confirmModerationActionAction}>
              <input type="hidden" name="actionId" value={action.id} />
              <button type="submit" disabled={hearingRunning} className={button("primary", "sm")}>
                {t("confirm")}
              </button>
            </form>
          )}
          <form action={rejectModerationActionAction}>
            <input type="hidden" name="actionId" value={action.id} />
            <button type="submit" className={button("secondary", "sm")}>
              {t("reject")}
            </button>
          </form>
        </div>
      ) : null}

      {openAppeal && !action.createdByMe ? (
        <form action={decideAppealAction} className="mt-5 grid gap-3 border-t border-line pt-4">
          <input type="hidden" name="actionId" value={action.id} />
          <label className="grid gap-1.5">
            <span className={FIELD_LABEL}>{t("decideLabel")}</span>
            <textarea name="decisionMessage" required minLength={20} maxLength={1200} rows={3} className={FIELD} />
            <span className={FIELD_HINT}>{t("decideHint")}</span>
          </label>
          {/* Auswahl statt zwei Knoepfe: name/value eines Absende-Knopfs kommt bei Server-Aktionen nicht verlaesslich an. */}
          <fieldset className="flex flex-wrap gap-4">
            {(["upheld", "lifted"] as const).map((outcome) => (
              <label key={outcome} className="flex items-center gap-2 text-small text-ink">
                <input type="radio" name="outcome" value={outcome} required />
                {outcome === "upheld" ? t("upheld") : t("liftedByAppeal")}
              </label>
            ))}
          </fieldset>
          <button type="submit" className={button("primary", "sm", "w-fit")}>
            {t("decideSubmit")}
          </button>
        </form>
      ) : null}

      {canLift && !openAppeal ? (
        <details className="mt-5 border-t border-line pt-4">
          <summary className={`${button("quiet", "sm")} cursor-pointer`}>{t("lift")}</summary>
          <form action={liftModerationActionAction} className="mt-3 grid gap-3">
            <input type="hidden" name="actionId" value={action.id} />
            <label className="grid gap-1.5">
              <span className={FIELD_LABEL}>{t("liftLabel")}</span>
              <textarea name="liftReason" required minLength={10} maxLength={1000} rows={2} className={FIELD} />
            </label>
            <button type="submit" className={button("secondary", "sm", "w-fit")}>
              {t("lift")}
            </button>
          </form>
        </details>
      ) : null}
    </article>
  );
}
