"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { saveSignupSourceAction, skipSignupSourceAction } from "@/features/personalInvite/entryActions";
import { button, FIELD, FIELD_LABEL, notice } from "@/features/ui/design";

/** Die Antworten, in dieser Reihenfolge. Der Schluessel ist zugleich der gespeicherte Wert (signup_sources.source). */
export const SOURCE_OPTIONS = ["invite", "podcast", "newsletter_blog", "program", "event", "search", "social", "other"] as const;

/**
 * Die freiwillige Frage "Wie bist du zu Made2Found gekommen?" (Etappe 1).
 *
 * Erscheint nur, wenn noch keine Herkunft feststeht - wer ueber einen Einladungslink oder ein Programm kommt,
 * wird nicht gefragt. Ueberspringen ist eine gleichwertige Antwort und wird nie wieder gefragt.
 * Es gibt bewusst weder eine Auswahlliste von Personen noch ein Freitextfeld fuer Namen: Das Tool zeigt nie, wer
 * schon dabei ist, und es entstehen keine Daten ueber Dritte. Bei "Eine Person hat mich eingeladen" darf ein Code
 * dabei sein - als Notnagel, freiwillig.
 */
export function SourceStep({ next, intent, classic = false, error }: { next: string; intent: string | null; classic?: boolean; error: boolean }) {
  const t = useTranslations("profile.journey.entry.source");
  const [source, setSource] = useState<string>("");
  return (
    <form action={saveSignupSourceAction} className="rounded-panel border border-line bg-surface p-6 shadow-card sm:p-8" data-source-step>
      <input type="hidden" name="next" value={next} />
      {intent ? <input type="hidden" name="intent" value={intent} /> : null}
      {classic ? <input type="hidden" name="classic" value="1" /> : null}
      <h1 className="text-title font-bold text-balance text-ink">{t("title")}</h1>
      <p className="mt-2 text-body text-muted">{t("hint")}</p>
      {error ? (
        <p role="alert" className={`mt-4 ${notice("alert")}`}>
          {t("error")}
        </p>
      ) : null}

      <fieldset className="mt-6 grid gap-2">
        <legend className="sr-only">{t("title")}</legend>
        {SOURCE_OPTIONS.map((option) => {
          const checked = source === option;
          return (
            <div key={option} className={`rounded-control border bg-surface px-3.5 py-3 ${checked ? "border-2 border-action" : "border-line"}`}>
              <label className="flex min-h-7 cursor-pointer items-center gap-3 text-body font-medium text-ink">
                <input
                  type="radio"
                  name="source"
                  value={option}
                  checked={checked}
                  onChange={() => setSource(option)}
                  required
                  className="h-5 w-5 shrink-0 accent-[var(--color-action)]"
                />
                {t(`options.${option}`)}
              </label>
              {option === "invite" && checked ? (
                <div className="mt-3 grid gap-2 pl-8">
                  <label htmlFor="invite-code" className={`${FIELD_LABEL} leading-snug`}>
                    {t("codeLabel")}
                  </label>
                  <input
                    id="invite-code"
                    name="inviteCode"
                    type="text"
                    inputMode="text"
                    autoComplete="off"
                    autoCapitalize="characters"
                    maxLength={20}
                    placeholder={t("codePlaceholder")}
                    className={FIELD}
                  />
                  <p className="text-small text-muted">{t("codeHint")}</p>
                </div>
              ) : null}
            </div>
          );
        })}
      </fieldset>

      <div className="mt-6 grid gap-1">
        <button type="submit" className={button("primary", "md", "w-full")}>
          {t("next")}
        </button>
        {/* Ueberspringen ist eine eigene Antwort; die Pflichtauswahl darf es nicht blockieren. */}
        <button type="submit" formAction={skipSignupSourceAction} formNoValidate className={button("quiet", "md", "w-full")}>
          {t("skip")}
        </button>
      </div>
    </form>
  );
}
