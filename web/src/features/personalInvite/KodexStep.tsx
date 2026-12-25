import { getTranslations } from "next-intl/server";
import { KodexList } from "@/features/kodex/KodexList";
import { acceptKodexAction } from "@/features/personalInvite/entryActions";
import { WelcomeLetterOpening } from "@/features/profile/WelcomeLetter";
import { button, notice } from "@/features/ui/design";

/**
 * Der Kodex im Einstieg (Etappe 1): Pflicht fuer neue Konten, ein Klick. Es gibt kein "Nein" - wer nicht zustimmen
 * will, schliesst die Seite. Die Bestaetigung steht mit der Textfassung im Zustimmungsprotokoll (accept_community_code).
 *
 * Nutzungsbedingungen (20270706120000): Gibt es eine geltende Fassung, steht ueber dem Knopf, dass der Klick auch ihr
 * zustimmt (der Kodex ist Teil davon). Festgehalten wird sie getrennt (accept_terms, Art member_terms).
 *
 * Kompakt (20.12.2026 mit Maria): ein freundlicher Einstieg fuer alle - die sieben Ueberschriften, jeder Satz zum
 * Aufklappen, die volle Fassung auf /kodex. Programm-Teilnehmende sehen den Kodex auf ihrer Begruessungsseite.
 *
 * Brief und Kodex auf einer Seite (25.12.2026 mit Maria): oben Marias Briefanfang (Foto, Gruss, zwei Absaetze, der
 * Rest zum Aufklappen), darunter der Kodex, dann ein Klick. Der Brief hatte eigene Umgangsregeln - die sind raus, der
 * Kodex ist die eine Fassung. Seit der Kartenreise (14.11.2026) bekamen neue Konten den Brief sonst gar nicht zu sehen.
 */
export async function KodexStep({
  next,
  intent,
  classic = false,
  error,
  termsVersion = null,
}: {
  next: string;
  intent: string | null;
  classic?: boolean;
  error: boolean;
  /** Geltende Fassung der Nutzungsbedingungen, wenn die Person ihr noch nicht zugestimmt hat - dann gilt der Klick fuer beides. */
  termsVersion?: number | null;
}) {
  const t = await getTranslations("common.kodex");
  const tTerms = await getTranslations("common.termsConsent");
  const tEntry = await getTranslations("profile.journey.entry.kodex");
  return (
    <form action={acceptKodexAction} className="rounded-panel border border-line bg-surface p-6 shadow-card sm:p-8" data-kodex-step>
      <input type="hidden" name="next" value={next} />
      {intent ? <input type="hidden" name="intent" value={intent} /> : null}
      {classic ? <input type="hidden" name="classic" value="1" /> : null}
      {termsVersion ? <input type="hidden" name="termsVersion" value={termsVersion} /> : null}
      <WelcomeLetterOpening />
      <h2 className="mt-8 border-t border-line pt-6 text-heading font-bold text-balance text-ink">{tEntry("title")}</h2>
      <p className="mt-2 text-body text-muted">{tEntry("intro")}</p>
      {error ? (
        <p role="alert" className={`mt-4 ${notice("alert")}`}>
          {tEntry("error")}
        </p>
      ) : null}
      <div className="mt-6 rounded-card border border-line bg-page p-4">
        <KodexList compact />
      </div>
      {termsVersion ? (
        <p className="mt-5 text-small text-ink-soft" data-kodex-terms>
          {tTerms.rich("entryLine", {
            link: (chunks) => (
              <a href="/nutzungsbedingungen" target="_blank" rel="noopener" className="font-medium text-action-ink underline underline-offset-2">
                {chunks}
              </a>
            ),
          })}
        </p>
      ) : null}
      <button type="submit" className={button("primary", "md", termsVersion ? "mt-3 w-full" : "mt-6 w-full")}>
        {t("accept")}
      </button>
      <p className="mt-3 text-small text-muted">
        <a href="/kodex" target="_blank" rel="noopener" className="font-medium text-action-ink underline underline-offset-2">
          {tEntry("fullLink")}
        </a>
      </p>
    </form>
  );
}
