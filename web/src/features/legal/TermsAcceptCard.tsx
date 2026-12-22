import { getTranslations } from "next-intl/server";
import { acceptTermsAction } from "@/features/legal/termsActions";
import type { TermsStatus } from "@/features/legal/termsConsent";
import { button, notice } from "@/features/ui/design";

/**
 * Zustimmen unter dem Text der Nutzungsbedingungen - nur fuer Angemeldete und nur bei einer geltenden Fassung (nie beim
 * Entwurf). Wer schon zugestimmt hat, liest eine Zeile statt eines Knopfs.
 */
export async function TermsAcceptCard({ status, result, back }: { status: TermsStatus; result: string | null; back: string | null }) {
  if (status.requiredVersion === null) return null;
  const t = await getTranslations("common.termsConsent");
  if (status.accepted) {
    return (
      <p id="zustimmen" role={result === "ok" ? "status" : undefined} className={`mt-6 scroll-mt-24 ${notice("ok")}`} data-terms-accepted>
        {t("accepted", { number: status.requiredVersion })}
      </p>
    );
  }
  return (
    <form id="zustimmen" action={acceptTermsAction} className="mt-6 grid scroll-mt-24 gap-3 rounded-card border border-line bg-surface p-5 md:p-6" data-terms-accept>
      <input type="hidden" name="termsVersion" value={status.requiredVersion} />
      {back ? <input type="hidden" name="weiter" value={back} /> : null}
      <h2 className="text-heading font-semibold text-ink">{t("acceptTitle")}</h2>
      {result === "fehler" ? (
        <p role="alert" className={notice("alert")}>
          {t("acceptError")}
        </p>
      ) : null}
      {status.acceptedBefore && status.changeNote ? <p className="text-body text-ink">{t("acceptUpdated", { note: status.changeNote })}</p> : null}
      <p className="text-small text-ink-soft">{t("acceptText", { number: status.requiredVersion })}</p>
      <div>
        <button type="submit" className={button("primary", "md")}>
          {t("acceptButton")}
        </button>
      </div>
    </form>
  );
}
