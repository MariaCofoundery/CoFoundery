import { redirect } from "next/navigation";
import { normalizeNextPath } from "@/features/auth/authRedirects";
import { PublicLanguageSwitcher } from "@/features/i18n/PublicLanguageSwitcher";
import { ProfileJourney } from "@/features/profile/journey/ProfileJourney";
import { ProgramEntryWelcome } from "@/features/profile/journey/ProgramEntryWelcome";
import { getProgramEntryInfo } from "@/features/profile/journey/programEntry";
import { getProfileBasicsRow } from "@/features/profile/profileData";
import { entryGateOpen, getEntryGate } from "@/features/personalInvite/entryGate";
import { isProfileJourneyEnabled } from "@/features/profile/journey/journeyFlag";
import { KodexStep } from "@/features/personalInvite/KodexStep";
import { termsPending } from "@/features/legal/termsConsent";
import { getMyTermsStatus } from "@/features/legal/termsData";
import { KodexList } from "@/features/kodex/KodexList";
import { WelcomeLetterOpening } from "@/features/profile/WelcomeLetter";
import { programEntryFromPath } from "@/features/auth/betaAccess";
import { SourceStep } from "@/features/personalInvite/SourceStep";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/**
 * Der Einstieg als Kartenreise - ein Zusatzweg neben `/welcome`.
 *
 * Gleiche Pforte wie dort: Wer nicht angemeldet ist, geht zum Login; wer schon
 * eingefuehrt wurde, kommt nicht noch einmal hierher. Sonst waere dies eine
 * zweite Tuer an den Pruefungen des Einstiegs vorbei.
 */
export default async function WelcomeJourneyPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; intent?: string; classic?: string }>;
}) {
  const params = await searchParams;
  const next = normalizeNextPath(params.next);
  const supabase = await createClient();
  const {
    data: { user },
  } = await getRequestUser();
  if (!user?.id) redirect(`/login?next=${encodeURIComponent("/welcome/reise")}`);

  const [profile, core] = await Promise.all([
    getProfileBasicsRow(supabase, user.id).catch(() => null),
    Promise.resolve(
      supabase.from("person_core").select("onboarding_completed_at, display_name").eq("user_id", user.id).maybeSingle()
    )
      .then((result) => result.data)
      .catch(() => null),
  ]);
  if (core?.onboarding_completed_at) redirect(next);
  const programEntry = await getProgramEntryInfo(supabase, next);
  // Vor der Reise (Etappe 1): erst der Kodex, dann - nur ohne feststehende Herkunft - die freiwillige Frage. Beim
  // Programm-Einstieg steht der Kodex auf der Begruessungsseite mit drauf (20.12.2026).
  const gate = await getEntryGate(supabase);
  // Nutzungsbedingungen (20270706120000): nur mit geltender Fassung und nur, wenn noch nicht zugestimmt.
  const terms = await getMyTermsStatus(supabase);
  const termsVersion = termsPending(terms) ? terms.requiredVersion : null;
  const intent = params.intent === "advisor" ? "advisor" : null;
  const orgInvite = programEntryFromPath(next)?.kind === "advisor-org";

  // Wer den klassischen Einstieg will (classic=1 oder PROFILE_JOURNEY=false), geht nach Kodex und Herkunft dorthin zurueck.
  if (!programEntry && !entryGateOpen(gate, orgInvite) && (params.classic === "1" || !isProfileJourneyEnabled())) {
    const query = new URLSearchParams({ classic: "1" });
    if (next !== "/dashboard") query.set("next", next);
    if (intent) query.set("intent", intent);
    redirect(`/welcome?${query.toString()}`);
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(103,232,249,.14),transparent_38%),radial-gradient(circle_at_80%_10%,rgba(124,58,237,.09),transparent_34%),linear-gradient(180deg,#fff,#f8fafc)] px-4 py-8 md:px-8 md:py-12">
      <div className="mx-auto w-full max-w-xl">
        <div className="mb-4 flex justify-end">
          <PublicLanguageSwitcher />
        </div>
        {programEntry ? (
          // Programm-Einstieg (02.12.2026): nur der Name, dann direkt zum Team. Seit 20.12.2026 steht der Kodex hier mit
          // drauf (Begruessung zuerst, kein eigener Schritt davor), und die Herkunft ist "Programm" - keine Frage.
          <ProgramEntryWelcome
            initialName={profile?.display_name ?? core?.display_name ?? ""}
            next={next}
            orgName={programEntry.orgName}
            error={params.error ?? null}
            kodex={gate.kodexAccepted ? null : <KodexList compact />}
            letter={<WelcomeLetterOpening heading="h2" />}
            termsVersion={termsVersion}
          />
        ) : !gate.kodexAccepted ? (
          <KodexStep next={next} intent={intent} classic={params.classic === "1"} error={params.error === "kodex"} termsVersion={termsVersion} />
        ) : !gate.sourceKnown && !orgInvite ? (
          // Wer von einer Organisation eingeladen wurde, hat seine Herkunft mit dem Kodex bekommen - keine Frage.
          <SourceStep next={next} intent={intent} classic={params.classic === "1"} error={params.error === "source"} />
        ) : (
          <ProfileJourney
            initialName={profile?.display_name ?? core?.display_name ?? ""}
            // Nur ein ausdruecklicher Advisor-Link belegt vor; sonst waehlt die Person selbst.
            initialAreas={params.intent === "advisor" ? ["advise"] : []}
            next={next}
            error={params.error ?? null}
          />
        )}
      </div>
    </main>
  );
}
