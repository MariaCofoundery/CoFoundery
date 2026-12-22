import { getLocale, getTranslations } from "next-intl/server";
import { confirmExpertAgreementAction } from "@/features/experts/agreementActions";
import { parseMyAgreement, type Agreement } from "@/features/experts/agreementModel";
import { formatDay } from "@/features/experts/requestModel";
import { button, CARD, chip } from "@/features/ui/design";

type RpcClient = { rpc: (name: string) => PromiseLike<{ data: unknown; error: unknown }> };

/**
 * Die eigene Vereinbarung zur Provision (Teil C): welcher Satz heute gilt, laufende und kommende Vereinbarungen,
 * bestaetigen mit einem Klick. Marias Notiz sieht die Fachperson nie.
 */
export async function ExpertAgreementCard({ client }: { client: RpcClient }) {
  const [{ data, error }, t, locale] = await Promise.all([
    client.rpc("get_my_expert_agreement"),
    getTranslations("advisor.offer.agreement"),
    getLocale(),
  ]);
  const mine = error ? null : parseMyAgreement(data);
  if (!mine) return null;
  // "Danach wieder der Satz aus den Bedingungen" nur, wenn danach keine weitere Vereinbarung folgt.
  const line = (row: Agreement) => {
    const text = t(row.validUntil ? "lineUntil" : "lineOpen", {
      percent: row.percent,
      from: formatDay(row.validFrom, locale),
      until: row.validUntil ? formatDay(row.validUntil, locale) : "",
    });
    const followed = mine.agreements.some((other) => other.validFrom > row.validFrom);
    return row.validUntil && !followed ? `${text} ${t("afterBase", { base: mine.basePercent })}` : text;
  };

  return (
    <section id="vereinbarung" aria-labelledby="agreement-title" className={`mt-5 scroll-mt-24 ${CARD}`}>
      <h2 id="agreement-title" className="text-heading font-semibold text-ink">
        {t("title")}
      </h2>
      <p className="mt-1 text-body text-muted">{t("today", { percent: mine.todayPercent })}</p>
      {mine.agreements.length === 0 ? (
        <p className="mt-3 text-small text-ink-soft">{t("none", { base: mine.basePercent })}</p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {mine.agreements.map((row) => (
            <li key={row.id} className="grid gap-2 rounded-control bg-page px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className={chip(row.state === "current" ? "ok" : "neutral")}>{t(`state.${row.state}`)}</span>
                <span className="text-small text-muted">{t("agreedOn", { date: formatDay(row.agreedOn, locale) })}</span>
              </div>
              <p className="text-body text-ink">{line(row)}</p>
              {row.confirmedAt ? (
                <p className="text-small text-muted">{t("confirmedOn", { date: formatDay(row.confirmedAt, locale) })}</p>
              ) : (
                <form action={confirmExpertAgreementAction}>
                  <input type="hidden" name="agreementId" value={row.id} />
                  <button type="submit" className={button("primary", "sm")}>
                    {t("confirm")}
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-small text-muted">{t("rest")}</p>
    </section>
  );
}
