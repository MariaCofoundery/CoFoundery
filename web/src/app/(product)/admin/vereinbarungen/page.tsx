import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { adminEndExpertAgreementAction, adminSaveExpertAgreementAction } from "@/features/experts/agreementActions";
import { AGREEMENT_MAX_PERCENT, AGREEMENT_RESULT_KEYS, parseAdminAgreements, type Agreement } from "@/features/experts/agreementModel";
import { formatDay } from "@/features/experts/requestModel";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { button, CARD, chip, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const OK_RESULTS = new Set(["saved", "ended", "withdrawn"]);

/** Heute in Berlin als JJJJ-MM-TT (Formular-Voreinstellung; der Server laeuft in UTC). */
function berlinToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/**
 * Vereinbarungen pro Fachperson (Nutzungsbedingungen-Entwurf Teil C). Einzeln verhandelbar sind nur Provisionssatz und
 * Dauer, hoechstens 15 %. Aendern heisst: laufende beenden und eine neue eintragen; alte bleiben als Verlauf. Auf die
 * Reihenfolge der Vorschlaege hat der Satz keinen Einfluss.
 */
export default async function AdminAgreementsPage({ searchParams }: { searchParams: Promise<{ ergebnis?: string }> }) {
  const client = await requirePlatformAdmin();
  const [{ data, error }, t, locale, query] = await Promise.all([
    client.rpc("admin_expert_agreements"),
    getTranslations("admin.agreements"),
    getLocale(),
    searchParams,
  ]);
  const people = parseAdminAgreements(error ? null : data);
  const result = query.ergebnis && (AGREEMENT_RESULT_KEYS as readonly string[]).includes(query.ergebnis) ? query.ergebnis : null;
  const today = berlinToday();
  const period = (row: Agreement) =>
    row.validUntil
      ? t("period", { from: formatDay(row.validFrom, locale), until: formatDay(row.validUntil, locale) })
      : t("periodOpen", { from: formatDay(row.validFrom, locale) });

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href="/admin" className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
        {"← "}
        {t("back")}
      </Link>
      <h1 className="mt-2 text-display font-bold text-ink">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-lead text-ink-soft">{t("intro", { max: AGREEMENT_MAX_PERCENT })}</p>

      {result ? (
        <p role={OK_RESULTS.has(result) ? "status" : "alert"} className={`mt-5 ${notice(OK_RESULTS.has(result) ? "ok" : "alert")}`}>
          {t(`results.${result}`)}
        </p>
      ) : null}
      {error ? <p className={`mt-5 ${notice("alert")}`}>{t("loadError")}</p> : null}

      {people.length === 0 && !error ? <p className="mt-6 text-body text-muted">{t("none")}</p> : null}

      <div className="mt-6 grid gap-5">
        {people.map((person) => (
          <section key={person.userId} id={`person-${person.userId}`} aria-labelledby={`title-${person.userId}`} className={`scroll-mt-24 ${CARD}`}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={`title-${person.userId}`} className="text-heading font-semibold text-ink">
                {person.name || t("noName")}
              </h2>
              <span className={chip("neutral")}>{t("tier", { tier: person.tier })}</span>
              <span className="text-small text-ink-soft">{t("today", { percent: person.todayPercent })}</span>
            </div>

            {person.agreements.length === 0 ? (
              <p className="mt-2 text-small text-muted">{t("noAgreements")}</p>
            ) : (
              <ul className="mt-3 grid gap-2">
                {person.agreements.map((row) => (
                  <li key={row.id} className="grid gap-2 rounded-control bg-page px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-body font-semibold text-ink">{t("percent", { percent: row.percent })}</span>
                      <span className={chip(row.state === "current" ? "ok" : row.state === "upcoming" ? "action" : "neutral")}>{t(`state.${row.state}`)}</span>
                      <span className="text-small text-ink-soft">{period(row)}</span>
                      <span className={chip(row.confirmedAt ? "neutral" : "alert")}>{row.confirmedAt ? t("confirmed") : t("unconfirmed")}</span>
                    </div>
                    <p className="text-small text-muted">
                      {t("agreedOn", { date: formatDay(row.agreedOn, locale) })}
                      {row.note ? ` · ${row.note}` : ""}
                    </p>
                    {row.state === "current" ? (
                      <form action={adminEndExpertAgreementAction} className="flex flex-wrap items-end gap-3">
                        <input type="hidden" name="agreementId" value={row.id} />
                        <input type="hidden" name="userId" value={person.userId} />
                        <label className="grid gap-1">
                          <span className="text-small text-ink-soft">{t("lastDay")}</span>
                          <input type="date" name="lastDay" required min={today} max={row.validUntil ?? undefined} defaultValue={today} className={FIELD} />
                        </label>
                        <button type="submit" className={button("secondary", "sm")}>
                          {t("end")}
                        </button>
                      </form>
                    ) : null}
                    {row.state === "upcoming" ? (
                      <form action={adminEndExpertAgreementAction}>
                        <input type="hidden" name="agreementId" value={row.id} />
                        <input type="hidden" name="userId" value={person.userId} />
                        <button type="submit" className={button("secondary", "sm")}>
                          {t("withdraw")}
                        </button>
                      </form>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}

            <details className="mt-4 border-t border-line pt-4">
              <summary className="cursor-pointer text-small font-semibold text-action-ink">{t("add")}</summary>
              <form action={adminSaveExpertAgreementAction} className="mt-3 grid gap-4 sm:grid-cols-2">
                <input type="hidden" name="userId" value={person.userId} />
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("form.percent")}</span>
                  <input type="number" name="percent" required min={0} max={AGREEMENT_MAX_PERCENT} step={1} inputMode="numeric" className={FIELD} />
                  <span className={FIELD_HINT}>{t("form.percentHint", { max: AGREEMENT_MAX_PERCENT })}</span>
                </label>
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("form.agreedOn")}</span>
                  <input type="date" name="agreedOn" required max={today} defaultValue={today} className={FIELD} />
                </label>
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("form.validFrom")}</span>
                  <input type="date" name="validFrom" required defaultValue={today} className={FIELD} />
                </label>
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("form.validUntil")}</span>
                  <input type="date" name="validUntil" min={today} className={FIELD} />
                  <span className={FIELD_HINT}>{t("form.validUntilHint")}</span>
                </label>
                <label className="grid gap-1.5 sm:col-span-2">
                  <span className={FIELD_LABEL}>{t("form.note")}</span>
                  <input type="text" name="note" maxLength={500} className={FIELD} />
                  <span className={FIELD_HINT}>{t("form.noteHint")}</span>
                </label>
                <p className="text-small text-muted sm:col-span-2">{t("form.changeHint")}</p>
                <div className="sm:col-span-2">
                  <button type="submit" className={button("primary", "sm")}>
                    {t("form.save")}
                  </button>
                </div>
              </form>
            </details>
          </section>
        ))}
      </div>
    </main>
  );
}
