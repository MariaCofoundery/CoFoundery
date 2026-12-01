import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AdvisorPageHeader } from "@/features/advisor/AdvisorPageHeader";
import type { ProgramMeta } from "@/features/advisor/programTeamsData";

export type ProgramTeamTab = "overview" | "team_compare" | "venture_compare" | "setup" | "tools";

/**
 * Kopf und Reiter einer Team-Seite beim Accelerator. Reiter gibt es nur für das, was das Programm angekreuzt hat; die Ziele sind
 * die bestehenden Seiten (Teambericht, Founder Setup des Programms) oder die neuen Seiten dieses Bereichs. Nur lesen.
 */
export async function ProgramTeamHeader({ meta, active, names, locale }: { meta: ProgramMeta; active: ProgramTeamTab; names: string[]; locale: string }) {
  const t = await getTranslations("advisor.programTeams");
  const date = meta.accessEndsAt
    ? new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "long", timeZone: "Europe/Berlin" }).format(new Date(meta.accessEndsAt))
    : "—";
  const tools = ["financing", "checkin", "testproject"].some((v) => meta.views.includes(v as never));
  const tabs: { key: ProgramTeamTab; href: string }[] = [
    { key: "overview", href: `/advisor/teams/${meta.programId}` },
    ...(meta.views.includes("team_compare") ? [{ key: "team_compare" as const, href: `/teams/${meta.teamId}/workstyle` }] : []),
    ...(meta.views.includes("venture_compare") ? [{ key: "venture_compare" as const, href: `/advisor/teams/${meta.programId}/vorhaben` }] : []),
    ...(meta.views.includes("setup") ? [{ key: "setup" as const, href: `/advisor/programm/${meta.programId}?tab=setup` }] : []),
    ...(tools ? [{ key: "tools" as const, href: `/advisor/teams/${meta.programId}/werkzeuge` }] : []),
  ];
  return (
    <>
      <Link href="/advisor/teams" className="inline-flex min-h-11 items-center text-sm font-medium text-slate-600 underline-offset-4 hover:underline">{t("back")}</Link>
      <AdvisorPageHeader eyebrow={meta.orgName} title={meta.teamName ?? "—"} text={t("header.meta", { names: names.filter(Boolean).join(", ") || "—", date })}>
        <nav aria-label={meta.teamName ?? t("nav")} className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={tab.key === active ? "page" : undefined}
              className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-medium ${tab.key === active ? "bg-white text-slate-900" : "bg-white/15 text-white hover:bg-white/25"}`}
            >
              {t(`tabs.${tab.key}`)}
            </Link>
          ))}
        </nav>
      </AdvisorPageHeader>
    </>
  );
}
