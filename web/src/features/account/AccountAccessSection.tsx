import { getTranslations } from "next-intl/server";
import { requestEmailChangeAction, signOutEverywhereAction } from "@/features/account/accountActions";
import { ClearDraftsForm } from "@/features/interviews/ClearDraftsForm";
import {
  accountStatusSection,
  isAccountStatusFailure,
  type AccountStatus,
} from "@/features/account/accountStatus";
import { ACCOUNT_CARD as CARD, ACCOUNT_PRIMARY as PRIMARY, ACCOUNT_SECONDARY as SECONDARY, AccountHead } from "@/features/account/accountUi";
import { SubmitButton } from "@/features/ui/SubmitButton";





/**
 * Der Zugang zum Konto.
 *
 * Bis 18.09.2026 stand im Konto nur ein Benachrichtigungsschalter und die
 * Loeschung. Die eigene Mailadresse stand NIRGENDS im Produkt - man konnte
 * nicht einmal nachsehen, mit welcher man angemeldet ist. Bei einer Anmeldung,
 * die ausschliesslich ueber Magic Links laeuft, ist das die Angabe, an der
 * alles haengt.
 */
export async function AccountAccessSection({
  email,
  pendingInvitations,
  status,
}: {
  email: string | null;
  /**
   * Offene Einladungen an die AKTUELLE Adresse.
   *
   * Einladungen werden ueber die Mailadresse im Token zugeordnet
   * (`invited_email = lower(auth.jwt()->>'email')` in den Policies auf
   * `participants`). Nach einem Wechsel greift diese Zuordnung nicht mehr -
   * deshalb steht die Zahl hier, bevor jemand wechselt, und nicht als
   * Ueberraschung danach.
   */
  pendingInvitations: number;
  status: AccountStatus | null;
}) {
  const t = await getTranslations("dashboard");
  // Nur die eigenen Meldungen: Eine gespeicherte Sprache gehoert nicht hierher.
  const own = status && accountStatusSection(status) === "access" ? status : null;
  const message = own ? t(`account.access.status.${own}`) : null;
  const isError = own !== null && isAccountStatusFailure(own);

  return (
    <section id="anmeldung" className={`${CARD} mt-5`}>
      <AccountHead icon="person" tone="violet" title={t("account.access.title")} text={t("account.access.text")} />

      <div className="mt-5 rounded-control border border-line-strong bg-surface p-4">
        <p className="text-xs font-semibold text-muted">
          {t("account.access.currentLabel")}
        </p>
        <p className="mt-1 break-all text-base font-medium text-ink">
          {email ?? t("account.access.unknownEmail")}
        </p>
      </div>

      {message ? (
        <p
          role="status"
          className={`mt-4 rounded-card px-4 py-3 text-body ${
            isError ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900"
          }`}
        >
          {message}
        </p>
      ) : null}

      {/* Eingeklappt: Die meisten Menschen kommen hierher, um nachzusehen,
          welche Adresse es ist - nicht um sie zu wechseln. */}
      <details className="mt-4">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-small font-semibold text-[#6d49e0]">
          {t("account.access.changeCta")}
        </summary>

        <form action={requestEmailChangeAction} className="mt-3 grid gap-3">
          <label className="grid gap-2 text-small font-medium text-ink-soft">
            {t("account.access.newEmailLabel")}
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder={t("account.access.newEmailPlaceholder")}
              className="min-h-11 rounded-control border border-line bg-surface px-3 text-small outline-none focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
            />
          </label>

          <p className="rounded-card bg-page px-4 py-3 text-body text-muted">
            {t("account.access.doubleConfirmHint")}
          </p>

          {pendingInvitations > 0 ? (
            <p className="rounded-card border border-amber-200 bg-amber-50 px-4 py-3 text-body text-amber-900">
              {t("account.access.pendingInvitations", { count: pendingInvitations })}
            </p>
          ) : null}

          <SubmitButton
            label={t("account.access.submit")}
            pendingLabel={t("account.access.submitPending")}
            className={PRIMARY}
          />
        </form>
      </details>

      <div className="mt-6 border-t border-line pt-5">
        <h3 className="text-base font-semibold text-ink">{t("account.access.signOutTitle")}</h3>
        <p className="mt-2 text-body text-muted">{t("account.access.signOutText")}</p>
        <ClearDraftsForm action={signOutEverywhereAction} className="mt-3">
          <SubmitButton
            label={t("account.access.signOutCta")}
            pendingLabel={t("account.access.signOutPending")}
            className={SECONDARY}
          />
        </ClearDraftsForm>
      </div>
    </section>
  );
}
