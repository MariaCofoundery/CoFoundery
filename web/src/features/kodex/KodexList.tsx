import { getTranslations } from "next-intl/server";
import { KODEX_ITEMS } from "@/features/kodex/kodex";

/** Die sieben Saetze des Kodex, nummeriert. Gleich auf der Seite /kodex und im Einstieg. */
export async function KodexList() {
  const t = await getTranslations("common.kodex.items");
  return (
    <ol className="grid gap-5">
      {KODEX_ITEMS.map((key, index) => (
        <li key={key} className="grid gap-1.5">
          <p className="flex items-center gap-2.5 text-body font-semibold text-ink">
            <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-action-soft text-micro font-bold text-action-ink">
              {index + 1}
            </span>
            {t(`${key}.title`)}
          </p>
          <p className="text-small text-ink-soft">{t(`${key}.text`)}</p>
        </li>
      ))}
    </ol>
  );
}
