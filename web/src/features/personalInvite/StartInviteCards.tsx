import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getTranslations } from "next-intl/server";
import { KODEX_PREVIOUS_VERSION, KODEX_TEXT_VERSION } from "@/features/kodex/kodex";
import { InviteLinkPanel } from "@/features/personalInvite/InviteLinkPanel";
import { getMyInviteLink, hasAcceptedKodex } from "@/features/personalInvite/inviteLinkData";
import { button, CARD } from "@/features/ui/design";

/**
 * Zwei kleine Karten auf der Startseite (Etappe 1):
 *   - Kodex: fuer BESTEHENDE Konten ein Hinweis, bis bestaetigt (neue Konten bestaetigen ihn im Einstieg). In Etappe 1 nur
 *     Hinweis, ab Etappe 2 Pflicht (Entscheidung von Maria, 18.12.2026).
 *   - Einladungslink: fuer alle ausser Menschen in einem laufenden Programm (dort kommt keine Karte).
 */
export async function KodexReminderCard({ client }: { client: SupabaseClient }) {
  if (await hasAcceptedKodex(client, KODEX_TEXT_VERSION)) return null;
  // Wer die Fassung davor bestaetigt hat, bekommt den Grund gesagt: ein neuer Satz, nicht "bitte bestaetigen" ohne Erklaerung.
  const updated = await hasAcceptedKodex(client, KODEX_PREVIOUS_VERSION);
  const t = await getTranslations("invite.personal.reminder");
  return (
    <section aria-labelledby="kodex-reminder" className="rounded-card border border-[#d9cffa] bg-action-soft p-5 md:p-6" data-kodex-reminder>
      <h2 id="kodex-reminder" className="text-heading font-semibold text-ink">
        {updated ? t("updatedTitle") : t("title")}
      </h2>
      <p className="mt-1.5 max-w-2xl text-body text-ink-soft">{updated ? t("updatedText") : t("text")}</p>
      <Link href="/kodex" className={button("primary", "md", "mt-4")}>
        {t("cta")}
      </Link>
    </section>
  );
}

export async function InviteLinkCard({ client }: { client: SupabaseClient }) {
  const link = await getMyInviteLink(client);
  // Im laufenden Programm, bei gesperrtem Link und bei einem Fehler: keine Karte (nichts, was ins Leere fuehrt).
  if (link.state !== "ok") return null;
  const t = await getTranslations("invite.personal.link");
  return (
    <section aria-labelledby="invite-link-card" className={`${CARD} grid gap-3`} data-invite-link-card>
      <h2 id="invite-link-card" className="text-heading font-semibold text-ink">
        {t("title")}
      </h2>
      <p className="max-w-2xl text-body text-muted">{t("text")}</p>
      <InviteLinkPanel link={link} />
    </section>
  );
}
