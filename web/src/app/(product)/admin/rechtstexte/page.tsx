import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { formatDay } from "@/features/experts/requestModel";
import { discardLegalDraftAction, publishLegalTextAction, saveLegalDraftAction } from "@/features/legal/legalActions";
import { LEGAL_RESULT_KEYS, LEGAL_TEXT_KEYS, LEGAL_TEXT_PATHS, parseAdminLegalTexts } from "@/features/legal/legalModel";
import { LegalTextBody } from "@/features/legal/LegalTextBody";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { button, CARD, chip, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const OK_RESULTS = new Set(["saved", "published", "discarded"]);

/**
 * Rechtstexte an einem Ort (Maria, 22.12.2026): Nutzungsbedingungen, Impressum und Datenschutzerklaerung selbst pflegen,
 * mit Entwurf, Vorschau, nummerierten Fassungen und Verlauf. Interne Notizen ("%%") zeigt nur die Vorschau hier.
 */

const ROWS = { terms: 24, imprint: 12, privacy: 30 } as const;
const PUBLISH_HINT = { terms: "publishHintTerms", imprint: "publishHint", privacy: "publishHintPrivacy" } as const;
export default async function AdminLegalTextsPage({ searchParams }: { searchParams: Promise<{ ergebnis?: string }> }) {
  const client = await requirePlatformAdmin();
  const [{ data, error }, t, locale, query] = await Promise.all([
    client.rpc("admin_legal_texts"),
    getTranslations("admin.legalTexts"),
    getLocale(),
    searchParams,
  ]);
  const texts = parseAdminLegalTexts(error ? null : data);
  const result = query.ergebnis && (LEGAL_RESULT_KEYS as readonly string[]).includes(query.ergebnis) ? query.ergebnis : null;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href="/admin" className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
        {"← "}
        {t("back")}
      </Link>
      <h1 className="mt-2 text-display font-bold text-ink">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-lead text-ink-soft">{t("intro")}</p>

      {result ? (
        <p role={OK_RESULTS.has(result) ? "status" : "alert"} className={`mt-5 ${notice(OK_RESULTS.has(result) ? "ok" : "alert")}`}>
          {t(`results.${result}`)}
        </p>
      ) : null}
      {error ? <p className={`mt-5 ${notice("alert")}`}>{t("loadError")}</p> : null}

      <div className="mt-6 grid gap-6">
        {LEGAL_TEXT_KEYS.map((key) => {
          const item = texts[key];
          const startBody = item.draft?.body ?? item.published?.body ?? "";
          return (
            <section key={key} id={`text-${key}`} aria-labelledby={`title-${key}`} className={`scroll-mt-24 ${CARD}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id={`title-${key}`} className="text-heading font-semibold text-ink">
                  {t(`names.${key}`)}
                </h2>
                <Link href={LEGAL_TEXT_PATHS[key]} className="text-small font-semibold text-action-ink underline-offset-4 hover:underline">
                  {t("openPublic")}
                </Link>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {item.published ? (
                  <span className={chip("ok")}>{t("publishedChip", { number: item.published.versionNo, date: formatDay(item.published.publishedAt, locale) })}</span>
                ) : (
                  <span className={chip("wait")}>{t("noVersion")}</span>
                )}
                {item.draft ? <span className={chip("action")}>{t("draftChip", { date: formatDay(item.draft.updatedAt, locale) })}</span> : null}
              </div>
              {item.consentVersion !== null && item.acceptedCount !== null ? (
                <p className="mt-2 text-small text-ink-soft" data-terms-accepted-count>
                  {t("acceptedCount", { count: item.acceptedCount, number: item.consentVersion })}
                </p>
              ) : null}
              <p className="mt-2 text-small text-muted">{item.published ? t("draftPrivate") : t("draftPublic", { path: LEGAL_TEXT_PATHS[key] })}</p>

              <form action={saveLegalDraftAction} className="mt-4 grid gap-2">
                <input type="hidden" name="key" value={key} />
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{item.draft ? t("editDraft") : t("startDraft")}</span>
                  <textarea name="body" required rows={ROWS[key]} defaultValue={startBody} className={`${FIELD} font-mono text-small`} />
                </label>
                <p className={FIELD_HINT}>{t("syntax")}</p>
                <div>
                  <button type="submit" className={button("primary", "sm")}>
                    {t("save")}
                  </button>
                </div>
              </form>

              {item.draft ? (
                <div className="mt-5 grid gap-4 border-t border-line pt-4">
                  <details>
                    <summary className="cursor-pointer text-small font-semibold text-action-ink">{t("preview")}</summary>
                    <div className="mt-3 rounded-control border border-line bg-page p-4">
                      <LegalTextBody body={item.draft.body} noteLabel={t("noteLabel")} />
                    </div>
                  </details>
                  <form action={publishLegalTextAction} className="grid gap-3 rounded-control bg-page p-4">
                    <input type="hidden" name="key" value={key} />
                    <p className="text-body font-semibold text-ink">{t("publishTitle", { number: (item.published?.versionNo ?? 0) + 1 })}</p>
                    <p className="text-small text-ink-soft">{t(PUBLISH_HINT[key])}</p>
                    {key === "terms" && item.published ? (
                      // Ab Fassung 2: muessen alle neu zustimmen? Zwei Radios statt zweier Knoepfe (Knoepfe verlieren name/value).
                      <fieldset className="grid gap-2" data-consent-choice>
                        <legend className={FIELD_LABEL}>{t("consentLabel")}</legend>
                        <label className="flex cursor-pointer items-start gap-3 text-small text-ink">
                          <input type="radio" name="consent" value="minor" required className="mt-0.5 h-5 w-5 accent-[#6D49E0]" />
                          {t("consentMinor")}
                        </label>
                        <label className="flex cursor-pointer items-start gap-3 text-small text-ink">
                          <input type="radio" name="consent" value="major" required className="mt-0.5 h-5 w-5 accent-[#6D49E0]" />
                          {t("consentMajor")}
                        </label>
                        <p className={FIELD_HINT}>{t("consentMajorHint")}</p>
                      </fieldset>
                    ) : null}
                    <label className="grid gap-1.5">
                      <span className={FIELD_LABEL}>{t("changeNote")}</span>
                      <input type="text" name="note" maxLength={300} className={FIELD} />
                    </label>
                    <label className="flex cursor-pointer items-start gap-3 text-small text-ink">
                      <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 h-5 w-5 accent-[#6D49E0]" />
                      {t("confirm")}
                    </label>
                    <div>
                      <button type="submit" className={button("primary", "sm")}>
                        {t("publish")}
                      </button>
                    </div>
                  </form>
                  <form action={discardLegalDraftAction}>
                    <input type="hidden" name="key" value={key} />
                    <button type="submit" className={button("quiet", "sm")}>
                      {t("discard")}
                    </button>
                  </form>
                </div>
              ) : null}

              {item.history.length > 0 ? (
                <div className="mt-5 border-t border-line pt-4">
                  <h3 className="text-small font-semibold text-ink">{t("history")}</h3>
                  <ul className="mt-2 grid gap-1 text-small text-ink-soft">
                    {item.history.map((row) => (
                      <li key={row.versionNo}>
                        {t("historyLine", { number: row.versionNo, date: formatDay(row.publishedAt, locale) })}
                        {key === "terms" && row.requiresConsent ? ` · ${t("historyConsent")}` : ""}
                        {row.changeNote ? ` · ${row.changeNote}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>
          );
        })}
      </div>
    </main>
  );
}
