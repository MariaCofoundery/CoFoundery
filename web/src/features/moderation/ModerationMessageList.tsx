import { getTranslations } from "next-intl/server";
import type { MyModerationAction } from "@/features/moderation/myModeration";
import { submitModerationAppealAction, submitModerationStatementAction } from "@/features/moderation/safetyActions";
import { button, CARD, chip, FIELD, FIELD_LABEL } from "@/features/ui/design";

function berlinDate(value: string | null, locale: string) {
  if (!value) return "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" }).format(date);
}

/**
 * Nachrichten der Moderation an die Person, auf /moderation und /gesperrt. Ruhig: keine Markenflaeche, Zustand als Chip.
 * Steht hier nur, was die Person sehen soll: die Nachricht an sie, die Frist der Anhoerung, ihr Einspruch. Den internen
 * Grund und die Meldung (und damit, wer gemeldet hat) gibt die Datenbank gar nicht heraus.
 */
export async function ModerationMessageList({ actions, locale, back }: { actions: MyModerationAction[]; locale: string; back: "/moderation" | "/gesperrt" }) {
  const t = await getTranslations("moderation.safety.page");
  return (
    <ul className="grid gap-4">
      {actions.map((action) => (
        <li key={action.id} className={CARD}>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-heading font-semibold text-ink">{t(`kinds.${action.kind}`)}</h2>
            <span className={chip(action.status === "active" ? (action.level >= 3 ? "alert" : "wait") : action.status === "proposed" ? "action" : "neutral")}>
              {t(`status.${action.status}`)}
            </span>
          </div>
          <p className="mt-1 text-small text-muted">
            {t("on", { date: berlinDate(action.decidedAt ?? action.createdAt, locale) })}
            {action.endsAt ? ` · ${t("until", { date: berlinDate(action.endsAt, locale) })}` : ""}
          </p>
          {action.kind === "hide" ? <p className="mt-3 text-body text-ink-soft">{t("hideText")}</p> : null}
          {action.message ? <p className="mt-3 max-w-2xl whitespace-pre-line text-body text-ink-soft">{action.message}</p> : null}

          {action.canState && action.hearingUntil ? (
            <form action={submitModerationStatementAction} className="mt-5 grid gap-3 border-t border-line pt-4">
              <input type="hidden" name="actionId" value={action.id} />
              <input type="hidden" name="back" value={back} />
              <p className="text-body font-semibold text-ink">{t("hearingTitle")}</p>
              <p className="text-small text-muted">{t("hearingText", { date: berlinDate(action.hearingUntil, locale) })}</p>
              <label className="grid gap-1.5">
                <span className={FIELD_LABEL}>{t("hearingLabel")}</span>
                <textarea name="statement" required maxLength={2000} rows={4} className={FIELD} />
              </label>
              <button type="submit" className={button("primary", "md", "w-fit")}>
                {t("hearingSubmit")}
              </button>
            </form>
          ) : null}
          {action.statement ? (
            <div className="mt-4 border-t border-line pt-4">
              <p className={FIELD_LABEL}>{t("yourStatement")}</p>
              <p className="mt-1 whitespace-pre-line text-small text-ink-soft">{action.statement}</p>
            </div>
          ) : null}

          {action.canAppeal ? (
            <form action={submitModerationAppealAction} className="mt-5 grid gap-3 border-t border-line pt-4">
              <input type="hidden" name="actionId" value={action.id} />
              <input type="hidden" name="back" value={back} />
              <p className="text-body font-semibold text-ink">{t("appealTitle")}</p>
              <p className="text-small text-muted">{t("appealText")}</p>
              <label className="grid gap-1.5">
                <span className={FIELD_LABEL}>{t("appealLabel")}</span>
                <textarea name="appeal" required maxLength={2000} rows={4} className={FIELD} />
              </label>
              <button type="submit" className={button("primary", "md", "w-fit")}>
                {t("appealSubmit")}
              </button>
            </form>
          ) : null}
          {action.appeal ? (
            <div className="mt-4 border-t border-line pt-4">
              <p className="text-small text-ink-soft">
                {action.appeal.outcome === "lifted" ? t("appealLifted") : action.appeal.outcome === "upheld" ? t("appealUpheld") : t("appealSent")}
              </p>
              {action.appeal.decisionMessage ? (
                <p className="mt-2 whitespace-pre-line text-small text-ink-soft">{action.appeal.decisionMessage}</p>
              ) : null}
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export { berlinDate };
