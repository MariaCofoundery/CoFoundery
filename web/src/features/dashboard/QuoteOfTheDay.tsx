import { getTranslations } from "next-intl/server";
import { quoteIndexFor } from "@/features/dashboard/quoteDayIndex";

/**
 * Zitat des Tages (Phase 11.5): klein, ruhig, kuratiert - kein Zufall, keine KI.
 * Founder- und Advisor-Dashboard nutzen dieselbe Komponente und denselben Satz.
 */
export async function QuoteOfTheDay({ className = "", tone = "light" }: { className?: string; tone?: "light" | "brand" }) {
  const t = await getTranslations("common.quoteOfTheDay");
  return (
    <figure className={`flex items-start gap-3 rounded-card px-4 py-3 ${tone === "brand" ? "bg-white/15" : "border border-line bg-surface"} ${className}`}>
      <span aria-hidden="true" className={`mt-0.5 text-2xl leading-none ${tone === "brand" ? "text-white" : "text-action/60"}`}>“</span>
      <div>
        <figcaption className={`text-micro font-semibold ${tone === "brand" ? "text-white" : "text-muted"}`}>{t("eyebrow")}</figcaption>
        <blockquote className={`mt-1 text-body ${tone === "brand" ? "text-white" : "text-ink-soft"}`}>{t(`quotes.q${quoteIndexFor(new Date())}`)}</blockquote>
      </div>
    </figure>
  );
}
