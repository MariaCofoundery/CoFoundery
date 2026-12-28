import Link from "next/link";
import { getTranslations } from "next-intl/server";

/**
 * Der Weg zurueck zur Begleitung ueber dem Sitzungsblatt eines begleiteten Paars.
 *
 * Bis 28.12.2026 standen hier drei Reiter (Report, Vorbereitung, Snapshot);
 * Report und Snapshot der frueheren Paar-Begleitung sind entfallen.
 *
 * Nicht im Druck.
 */
export async function AdvisorTeamNav() {
  const t = await getTranslations("advisor.area");
  return (
    <div className="mb-6 print:hidden">
      <Link
        href="/advisor/begleitung"
        className="inline-flex min-h-11 items-center text-small font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
      >
        ← {t("detail.back")}
      </Link>
    </div>
  );
}
