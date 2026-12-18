import Link from "next/link";
import { FindTabs } from "@/features/discovery/FindTabs";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { hasFounderDiscoveryAccess } from "@/features/discovery/discoveryAccess";
import { FounderDiscoveryCard } from "@/features/discovery/FounderDiscoveryCard";
import { getOwnSavedDiscoveryCandidates } from "@/features/discovery/discoverySavesData";
import type { FounderSearchPreferences } from "@/features/discovery/discoveryTypes";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { FIND_SECONDARY } from "@/features/discovery/findUi";

const SECONDARY_CTA_CLASS = FIND_SECONDARY;

const EMPTY_MUST_HAVES: FounderSearchPreferences["mustHaves"] = {
  minimumAvailabilityHoursPerWeek: null,
  acceptedRemoteModes: [],
  requiredRolesAny: [],
  requiredExpertiseAny: [],
  requiredCapabilityAreasAny: [],
  acceptedSearchIntents: [],
  acceptedStartHorizons: [],
  desiredLocationRegion: null,
  requiredIndustriesAny: [],
  acceptedCommitmentLevels: [],
  acceptedVentureStages: [],
  acceptedVentureGoals: [],
};

export default async function SavedFounderDiscoveryPage() {
  const t = await getTranslations("discovery");
  const supabase = await createClient();
  const { data: { user } } = await getRequestUser();
  if (!user?.id) redirect(`/login?next=${encodeURIComponent("/discovery/saved")}`);
  if (!(await hasFounderDiscoveryAccess(user.id, supabase))) redirect("/advisor/dashboard");

  const savedCandidates = await getOwnSavedDiscoveryCandidates(user.id, supabase);

  return (
    <main className="min-h-screen px-5 py-7 text-ink md:px-8 md:py-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
        <header className="brand-panel rounded-panel p-6 sm:p-8">
          {/* DIESELBE REITERREIHE WIE AUF DER UEBERSICHT. "Gemerkte" ist der
              dritte Ausschnitt derselben Profile und kein anderer Ort - wer
              hier steht, kommt mit einem Klick zurueck zu den anderen beiden.
              Damit braucht die Seite auch keinen eigenen Zurueck-Link mehr. */}
          <h1 className="mt-2 text-title font-bold text-balance md:text-display">{t("saved.title")}</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-white">{t("saved.description")}</p>
        </header>
        <FindTabs active="saved" />

        {savedCandidates.length > 0 ? (
          <div className="grid gap-5 lg:grid-cols-2">
            {savedCandidates.map(({ candidate }) => (
              <FounderDiscoveryCard
                key={candidate.profile.id}
                candidate={candidate}
                preferences={EMPTY_MUST_HAVES}
                t={t}
                saved
                showMatchReasons={false}
              />
            ))}
          </div>
        ) : (
          <section className="rounded-card border border-line bg-white/90 p-6 shadow-[0_18px_45px_rgba(15,23,42,0.06)]">
            <h2 className="text-xl font-semibold text-ink">{t("saved.emptyTitle")}</h2>
            <p className="mt-2 max-w-2xl text-body text-muted">{t("saved.emptyText")}</p>
            <div className="mt-5">
              <Link href="/discovery" className={SECONDARY_CTA_CLASS}>{t("saved.discover")}</Link>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
