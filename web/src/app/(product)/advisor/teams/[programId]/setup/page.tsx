import { notFound, redirect } from "next/navigation";
import { ProgramSetupView } from "@/features/advisor/ProgramSetupView";
import { ProgramTeamHeader } from "@/features/advisor/ProgramTeamHeader";
import { getProgramChecklist, getProgramMeta } from "@/features/advisor/programTeamsData";
import { getProgramConfirmedSetup } from "@/features/advisor/teamProgramData";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { ProductNavigationOverride } from "@/features/navigation/ProductShell";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/**
 * Founder Setup im Team-Arbeitsplatz (02.12.2026). Zeigt, was das Programm sehen darf: nur gemeinsam bestaetigte Vereinbarungen (die
 * Lesefunktion prueft Liste, Zustimmung aller und Programmende). Vorher lag das auf der zweiten Teamseite unter /advisor/programm.
 */
export default async function ProgramTeamSetupPage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  const { data: { user } } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath(`/advisor/teams/${programId}/setup`));
  const client = await createClient();
  const [meta, checklist, locale] = await Promise.all([getProgramMeta(client, programId), getProgramChecklist(client, programId), getRequestLocale()]);
  if (!meta || !checklist || !meta.views.includes("setup")) notFound();
  const items = checklist.active ? await getProgramConfirmedSetup(client, programId) : [];
  return (
    <>
      <ProductNavigationOverride activeView="advisor" matchingHref="/advisor/teams" />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <ProgramTeamHeader meta={meta} active="setup" names={checklist.members.map((m) => m.name)} locale={locale} />
        <div className="mt-6">
          <ProgramSetupView items={items} includesSetup={meta.views.includes("setup")} locale={locale} />
        </div>
      </main>
    </>
  );
}
