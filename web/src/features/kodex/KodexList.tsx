import { getTranslations } from "next-intl/server";
import { KODEX_ITEMS } from "@/features/kodex/kodex";

function KodexNumber({ value }: { value: number }) {
  return (
    <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-action-soft text-micro font-bold text-action-ink">
      {value}
    </span>
  );
}

/**
 * Die sieben Saetze des Kodex, nummeriert.
 *
 * Voll (Seite /kodex): Ueberschrift und Satz untereinander.
 * Kompakt (Einstieg, 20.12.2026 mit Maria): nur die sieben Ueberschriften, der Satz klappt beim Antippen auf. Wer genau
 * lesen will, kann; wer weiter will, sieht trotzdem, worum es geht. Ohne JavaScript (details/summary).
 */
export async function KodexList({ compact = false }: { compact?: boolean }) {
  const t = await getTranslations("common.kodex.items");
  if (compact) {
    return (
      <ol className="grid gap-1" data-kodex-compact>
        {KODEX_ITEMS.map((key, index) => (
          <li key={key}>
            <details className="group rounded-control px-1 py-1.5">
              <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2.5 text-body font-semibold text-ink [&::-webkit-details-marker]:hidden">
                <KodexNumber value={index + 1} />
                <span className="flex-1">{t(`${key}.title`)}</span>
                <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-90">›</span>
              </summary>
              <p className="mt-1 pl-[2.125rem] text-small text-ink-soft">{t(`${key}.text`)}</p>
            </details>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <ol className="grid gap-5">
      {KODEX_ITEMS.map((key, index) => (
        <li key={key} className="grid gap-1.5">
          <p className="flex items-center gap-2.5 text-body font-semibold text-ink">
            <KodexNumber value={index + 1} />
            {t(`${key}.title`)}
          </p>
          <p className="text-small text-ink-soft">{t(`${key}.text`)}</p>
        </li>
      ))}
    </ol>
  );
}
