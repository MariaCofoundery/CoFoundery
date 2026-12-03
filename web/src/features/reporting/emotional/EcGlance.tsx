import type { getTranslations } from "next-intl/server";
import type { EcGlanceRow } from "@/features/reporting/emotional/model";

type T = Awaited<ReturnType<typeof getTranslations>>;

/**
 * „Auf einen Blick“ (03.12.2026): ein ganzer Satz je Zeile, mit fettem Anfang, der Satz geht einfach weiter - so wiederholt sich
 * nichts. Feedback wird aus drei Teilen gebaut: sind alle gleich oft, steht das Wort nur einmal; sind zwei gleich, heisst das zweite
 * anders („gelegentlich“, „eher selten“). `t` ist der Namensraum `emotional.report`.
 */
export function ecGlanceSentence(t: T, row: EcGlanceRow): { lead: string; text: string } {
  if (row.area === "FB") {
    const order = ["praise", "critique", "ask"] as const;
    const present = order.filter((part) => row.fb[part] !== null);
    const levels = present.map((part) => row.fb[part]!);
    if (present.length === 3 && new Set(levels).size === 1) {
      return { lead: t("glance.FB.lead"), text: t("glance.FB.allSame", { word: t(`glance.FB.words.${levels[0]}`) }) };
    }
    const seen = new Set<string>();
    const parts = present.map((part) => {
      const level = row.fb[part]!;
      const word = seen.has(level) ? t(`glance.FB.alt.${level}`) : t(`glance.FB.words.${level}`);
      seen.add(level);
      return t(`glance.FB.parts.${part}`, { word });
    });
    const joined = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} ${t("glance.FB.and")} ${parts.at(-1)}`;
    return { lead: t("glance.FB.lead"), text: t("glance.FB.text", { parts: joined }) };
  }
  return { lead: t(`glance.${row.area}.${row.key}.lead`), text: t(`glance.${row.area}.${row.key}.text`) };
}

/** Die Zeilen als Liste; Vertrauen und Erholung tragen den Hinweis „nur für dich“. */
export function EcGlanceList({ t, rows, className }: { t: T; rows: EcGlanceRow[]; className?: string }) {
  if (rows.length === 0) return null;
  return (
    <ul className={className ?? "ec-glance"} data-ec-glance>
      {rows.map((row) => {
        const { lead, text } = ecGlanceSentence(t, row);
        return (
          <li key={`${row.area}-${row.key}`} data-area={row.area}>
            <b>{lead}</b> {text}
            {row.area === "VER" || row.area === "BEL" ? <span className="ec-glance-private"> · {t("glance.private")}</span> : null}
          </li>
        );
      })}
    </ul>
  );
}
