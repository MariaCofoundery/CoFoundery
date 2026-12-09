import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AdvisorPageHeader } from "@/features/advisor/AdvisorPageHeader";
import type { ProgramMeta } from "@/features/advisor/programTeamsData";

import { ScrollingTabNav } from "@/features/advisor/ScrollingTabNav";
import { LiveSession } from "@/features/advisor/LiveSession";
import { programTeamHref, type ProgramTeamTab } from "@/features/advisor/programTeamNav";

export { programTeamHref, type ProgramTeamTab };
export type ProgramTeamSubNav = { label: string; items: { key: string; label: string; href: string }[]; active: string };

/**
 * Der Team-Arbeitsplatz der Begleitung (02.12.2026, Konzept https://claude.ai/artifact/KbtFdMsfXgKiEvvTMCskP6): EIN Kopf und feste Reiter
 * fuer alle Seiten eines Teams im Programm. Vorher gab es zwei Teamseiten (/advisor/teams/… und /advisor/programm/…), und der
 * Teamvergleich oeffnete sich in der Founder-Ansicht. Reiter fuer Bereiche gibt es nur, wenn das Programm sie sehen darf.
 * "Ziele & Aufgaben" hat Unterreiter (Ziele, Aufgaben, Meilensteine, Updates); sie sind unterstrichene Textreiter im Inhalt und sehen
 * absichtlich anders aus als die Reiter im Kopf (Umbau 04.12.2026). "Notizen" hat keine zweite Reihe mehr.
 */

export async function ProgramTeamHeader({ meta, active, names, locale, sub }: { meta: ProgramMeta; active: ProgramTeamTab; names: string[]; locale: string; sub?: ProgramTeamSubNav }) {
  const t = await getTranslations("advisor.programTeams");
  const date = meta.accessEndsAt
    ? new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", { dateStyle: "long", timeZone: "Europe/Berlin" }).format(new Date(meta.accessEndsAt))
    : "—";
  const has = (view: string) => meta.views.includes(view as never);
  const tools = ["financing", "checkin", "testproject"].some(has);
  // Solange das Team noch nicht ganz zugestimmt hat, nur die Reiter, die schon etwas zeigen (05.12.2026).
  const keys: ProgramTeamTab[] = !meta.isActive ? ["overview", "notes"] : [
    "overview",
    ...(has("team_compare") || has("venture_compare") ? (["durchgang"] as const) : []),
    ...(has("team_compare") ? (["team_compare"] as const) : []),
    ...(has("venture_compare") ? (["venture_compare"] as const) : []),
    "people",
    ...(has("setup") ? (["setup"] as const) : []),
    ...(tools ? (["tools"] as const) : []),
    "work",
    "notes",
  ];
  return (
    <>
      <Link href="/advisor/teams" className="inline-flex min-h-11 items-center text-sm font-medium text-slate-600 underline-offset-4 hover:underline">{t("back")}</Link>
      <AdvisorPageHeader eyebrow={meta.orgName} title={meta.teamName ?? "—"} pinTitle={`${meta.teamName ?? "—"} › ${t(`tabs.${active}`)}`} text={t("header.meta", { names: names.filter(Boolean).join(", ") || "—", date })}>
        <ScrollingTabNav label={meta.teamName ?? t("nav")}>
          {keys.map((key) => (
            <Link
              key={key}
              href={programTeamHref(meta.programId, key)}
              aria-current={key === active ? "page" : undefined}
              className={`inline-flex min-h-10 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-sm font-medium ${key === active ? "bg-white text-slate-900" : "bg-white/15 text-white hover:bg-white/25"}`}
            >
              {t(`tabs.${key}`)}
            </Link>
          ))}
        </ScrollingTabNav>
      </AdvisorPageHeader>
      {sub ? (
        <ScrollingTabNav label={sub.label} subnav>
          {sub.items.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              aria-current={item.key === sub.active ? "page" : undefined}
              className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap border-b-2 px-0.5 text-sm font-semibold ${item.key === sub.active ? "border-violet-700 text-slate-950" : "border-transparent text-slate-600 hover:text-slate-900"}`}
            >
              {item.label}
            </Link>
          ))}
        </ScrollingTabNav>
      ) : null}
      {/* Notiz und Hinweis live (09.12.2026): auf jeder Seite des Teams, solange das Programm aktiv ist. */}
      {/* Im Durchgang stehen Notiz und Hinweis schon unter jedem Schritt; auf „Notizen“ schreibt man direkt ins Feld (sonst ueberschriebe das Speichern dort eine Live-Notiz). */}
      <LiveSession programId={meta.programId} views={meta.views} active={meta.isActive && active !== "durchgang" && active !== "notes"} />
    </>
  );
}
