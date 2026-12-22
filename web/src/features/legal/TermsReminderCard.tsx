import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getTranslations } from "next-intl/server";
import { termsPending } from "@/features/legal/termsConsent";
import { getMyTermsStatus } from "@/features/legal/termsData";
import { button } from "@/features/ui/design";

/**
 * Nutzungsbedingungen auf der Startseite (20270706120000): fuer bestehende Mitglieder ein freundlicher Hinweis, der
 * nichts sperrt. Erst die Anfrage an eine Fachperson verlangt die Zustimmung. Ohne geltende Fassung: keine Karte.
 */
export async function TermsReminderCard({ client }: { client: SupabaseClient }) {
  const status = await getMyTermsStatus(client);
  if (!termsPending(status)) return null;
  const t = await getTranslations("common.termsConsent");
  const updated = status.acceptedBefore && status.changeNote;
  return (
    <section aria-labelledby="terms-reminder" className="rounded-card border border-line bg-surface p-5 md:p-6" data-terms-reminder>
      <h2 id="terms-reminder" className="text-heading font-semibold text-ink">
        {updated ? t("cardUpdatedTitle") : t("cardTitle")}
      </h2>
      <p className="mt-1.5 max-w-2xl text-body text-ink-soft">{updated ? t("cardUpdatedText", { note: status.changeNote }) : t("cardText")}</p>
      <Link href="/nutzungsbedingungen#zustimmen" className={button("secondary", "md", "mt-4")}>
        {t("cardCta")}
      </Link>
    </section>
  );
}
