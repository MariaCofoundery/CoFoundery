import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getDiscoveryWorkstyleSignals } from "./workstyleSignalData";

export async function DiscoveryWorkstyle({
  candidateId,
  compact = false,
  signals: preloaded,
}: {
  candidateId: string;
  compact?: boolean;
  /** Bereits geladene Signale (Detailseite), sonst wird hier geladen. */
  signals?: Awaited<ReturnType<typeof getDiscoveryWorkstyleSignals>>;
}) {
  const t = await getTranslations("find.workstyle");
  const signals = preloaded ?? (await getDiscoveryWorkstyleSignals(await createClient(), candidateId));
  const visible = signals.filter(s => s.pattern !== "INSUFFICIENT_DATA");
  if (!visible.length && compact) return null;
  return <section className="mt-4 rounded-card border border-line p-4">
    <h3 className="text-small font-semibold">{t("title")}</h3>
    {visible.length ? <ul className="mt-2 space-y-3 text-small">{visible.slice(0, compact ? 2 : 6).map(signal => <li key={signal.area_key}>
      <span className="font-medium">{t(`areas.${signal.area_key}`)}</span><p>{t(signal.pattern)}</p>
    </li>)}</ul> : <p className="mt-2 text-small">{t("unavailable")}</p>}
    {!compact && <Link className="mt-3 inline-block text-small underline" href="/discovery/suche#workstyle">{t("settings")}</Link>}
  </section>;
}
