import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { signOutAction } from "@/app/(product)/dashboard/actions";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { berlinDate, ModerationMessageList } from "@/features/moderation/ModerationMessageList";
import { getMyModeration, TRUST_CONTACT_EMAIL } from "@/features/moderation/myModeration";
import { EntryFrame } from "@/features/ui/EntryFrame";
import { button, notice } from "@/features/ui/design";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const RESULTS = new Set(["appeal", "statement", "error", "closed"]);

/**
 * Die Seite fuer gesperrte und ausgeschlossene Konten (Etappe 2, Schritt 2; Vorschau "Gesperrt").
 *
 * Der Seitenaufbau leitet gesperrte Konten von allen Seiten der App hierher. Markenrahmen wie Anmeldung und Einladung,
 * ohne Leiste. Hier steht der Grund in den Worten der Moderation, die Dauer und der Weg zum Einspruch. Anmelden,
 * Datenexport, Konto loeschen und Abmelden gehen immer.
 */
export default async function RestrictedPage({ searchParams }: { searchParams: Promise<{ ergebnis?: string }> }) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/gesperrt"));

  const [t, tTrust, tResult, locale, view, query] = await Promise.all([
    getTranslations("moderation.safety.restricted"),
    getTranslations("moderation.safety"),
    getTranslations("moderation.safety.result"),
    getLocale(),
    getMyModeration(await createClient()),
    searchParams,
  ]);
  const restriction = view?.restriction ?? null;
  const result = query.ergebnis && RESULTS.has(query.ergebnis) ? query.ergebnis : null;
  // Die Massnahme hinter der Sperre zuerst; danach, was es sonst Offenes gibt (eine laufende Anhoerung zum Beispiel).
  const actions = (view?.actions ?? []).filter((action) => action.id === restriction?.actionId || action.canState);

  return (
    <EntryFrame asideText={t("frameText")}>
      {restriction ? (
        <>
          <h1 className="text-title font-bold text-balance text-ink">
            {restriction.kind === "excluded" ? t("excludedTitle") : t("suspendedTitle", { date: berlinDate(restriction.until, locale) })}
          </h1>
          <p className="mt-3 text-lead text-ink-soft">{restriction.kind === "excluded" ? t("excludedIntro") : t("intro")}</p>
        </>
      ) : (
        <>
          <h1 className="text-title font-bold text-balance text-ink">{t("notRestrictedTitle")}</h1>
          <p className="mt-3 text-lead text-ink-soft">{t("notRestrictedText")}</p>
          <Link href="/dashboard" className={button("primary", "md", "mt-6")}>
            {t("toStart")}
          </Link>
        </>
      )}

      {result ? (
        <p role={result === "error" || result === "closed" ? "alert" : "status"} className={`mt-5 ${notice(result === "error" || result === "closed" ? "alert" : "ok")}`}>
          {tResult(result)}
        </p>
      ) : null}

      {restriction && actions.length > 0 ? (
        <div className="mt-6">
          <ModerationMessageList actions={actions} locale={locale} back="/gesperrt" />
        </div>
      ) : null}

      {restriction ? (
        <>
          <p className="mt-6 text-body text-ink-soft">{t("stillPossible")}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a href="/api/account/export" className={button("secondary")}>
              {t("export")}
            </a>
            <Link href="/account" className={button("secondary")}>
              {t("account")}
            </Link>
            <form action={signOutAction}>
              <button type="submit" className={button("quiet")}>
                {t("logout")}
              </button>
            </form>
          </div>
        </>
      ) : null}

      <p className={`mt-6 ${notice("neutral")}`}>{tTrust("trust", { email: TRUST_CONTACT_EMAIL })}</p>
    </EntryFrame>
  );
}
