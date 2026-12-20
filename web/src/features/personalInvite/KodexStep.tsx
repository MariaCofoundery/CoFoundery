import { getTranslations } from "next-intl/server";
import { KodexList } from "@/features/kodex/KodexList";
import { acceptKodexAction } from "@/features/personalInvite/entryActions";
import { button, notice } from "@/features/ui/design";

/**
 * Der Kodex im Einstieg (Etappe 1): Pflicht fuer neue Konten, ein Klick. Es gibt kein "Nein" - wer nicht zustimmen
 * will, schliesst die Seite. Die Bestaetigung steht mit der Textfassung im Zustimmungsprotokoll (accept_community_code).
 *
 * Kompakt (20.12.2026 mit Maria): ein freundlicher Einstieg fuer alle - die sieben Ueberschriften, jeder Satz zum
 * Aufklappen, die volle Fassung auf /kodex. Programm-Teilnehmende sehen den Kodex auf ihrer Begruessungsseite.
 */
export async function KodexStep({ next, intent, classic = false, error }: { next: string; intent: string | null; classic?: boolean; error: boolean }) {
  const t = await getTranslations("common.kodex");
  const tEntry = await getTranslations("profile.journey.entry.kodex");
  return (
    <form action={acceptKodexAction} className="rounded-panel border border-line bg-surface p-6 shadow-card sm:p-8" data-kodex-step>
      <input type="hidden" name="next" value={next} />
      {intent ? <input type="hidden" name="intent" value={intent} /> : null}
      {classic ? <input type="hidden" name="classic" value="1" /> : null}
      <h1 className="text-title font-bold text-balance text-ink">{tEntry("title")}</h1>
      <p className="mt-2 text-body text-muted">{tEntry("intro")}</p>
      {error ? (
        <p role="alert" className={`mt-4 ${notice("alert")}`}>
          {tEntry("error")}
        </p>
      ) : null}
      <div className="mt-6 rounded-card border border-line bg-page p-4">
        <KodexList compact />
      </div>
      <button type="submit" className={button("primary", "md", "mt-6 w-full")}>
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
