import Link from "next/link";
import { TeamUnavailable } from "@/features/access/TeamUnavailable";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { completeFounderInTheWildRoundAction, openFounderInTheWildRevealAction } from "@/features/founderInTheWild/founderInTheWildActions";
import { getFounderInTheWildRound, getFounderInTheWildTeam, getOpenedFounderInTheWildReveal } from "@/features/founderInTheWild/founderInTheWildData";
import { normalizeLocale } from "@/i18n/config";
import { GuessTallyCard } from "@/features/collaborationLab/GuessTallyCard";
import { findGuessTallyForRound, getCollaborationGuessTally } from "@/features/collaborationLab/guessTally";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export default async function FounderInTheWildRevealOverview({ params, searchParams }: { params: Promise<{ teamId: string; roundId: string }>; searchParams: Promise<{ result?: string }> }) {
  const [{ teamId, roundId }, query] = await Promise.all([params, searchParams]); const roundPath = `/teams/${encodeURIComponent(teamId)}/collaboration-lab/founder-in-the-wild/${encodeURIComponent(roundId)}`;
  const supabase = await createClient(); const { data: { user } } = await getRequestUser(); if (!user) redirect(`/login?next=${encodeURIComponent(`${roundPath}/reveal`)}`);
  const team = await getFounderInTheWildTeam(teamId, user.id, supabase); if (!team) return <TeamUnavailable teamId={teamId} />; const round = await getFounderInTheWildRound(team, roundId, user.id, supabase); if (!round) notFound(); if (!round.wholeRoundAnswerComplete) redirect(roundPath);
  const [t, rawLocale] = await Promise.all([getTranslations("founderInTheWild.reveal"), getLocale()]); const locale = normalizeLocale(rawLocale); const partnerName = round.partner.displayName ?? (locale === "de" ? "dein Co-Founder" : "your co-founder");
  const allOpened = round.openedPromptPositions.length === round.prompts.length;
  const reveals = allOpened ? (await Promise.all(round.prompts.map((prompt) => getOpenedFounderInTheWildReveal({ team, roundId, position: prompt.position, userId: user.id, client: supabase })))).flatMap((entry) => entry ? [entry.reveal] : []) : [];
  const same = reveals.filter((reveal) => reveal.own.move[0] === reveal.partner.move[0]).length;
  // Die Bilanz kommt aus der Datenbank, nicht aus den Reveals: Sie soll auch
  // die frueheren Runden kennen, nicht nur die geoeffneten Karten hier.
  const tally = round.pack.hasGuess ? await getCollaborationGuessTally(supabase, teamId) : null;
  return <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-10"><Link href={`/teams/${encodeURIComponent(teamId)}/collaboration-lab/founder-in-the-wild`} className="text-small font-medium text-muted underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-[#6d49e0]">{t("back")}</Link>
    <header className="brand-panel relative mt-5 overflow-hidden rounded-panel px-6 py-8 sm:px-9"><h1 className="mt-3 text-title font-bold text-balance md:text-display">{t("title")}</h1><p className="mt-3 text-body text-white opacity-95">{t("intro")}</p><p className="mt-3 text-small font-medium text-white">{t("progress", { current: round.openedPromptPositions.length, total: round.prompts.length })}</p></header>
    {/* GEMELDET AM 21.09.2026: "Das Abschliessen hat nicht richtig
        funktioniert. Der Button fuehrte ins Nirgendwo." Er sagte nichts und
        raeumte alles weg. Hier steht jetzt, was passiert ist - und zwar oben
        und bei jedem Besuch, nicht nur einmal in einer Box weiter unten, die
        es nur gibt, wenn alle Karten offen sind. */}
    {round.status !== "active" ? <p role="status" className="mt-4 rounded-control border border-[#d9cff8] bg-[#f5f2fe] px-4 py-3 text-small text-[#2a1a6e]">{t("completedNotice")}</p> : null}
    {query.result === "waiting" ? <p role="status" className="mt-4 rounded-card bg-page px-4 py-3 text-small text-ink-soft">{t("waiting", { name: partnerName })}</p> : null}
    <section className="mt-6 divide-y divide-[#e4e2f0] rounded-card border border-line bg-surface px-5 sm:px-7">{round.prompts.map((prompt) => { const opened = round.openedPromptPositions.includes(prompt.position); return <article key={prompt.roundPromptId} className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-semibold tracking-wider text-muted">{opened ? t("view") : t("sealed")}</p><h2 className="mt-1 text-lg font-semibold">{prompt.content.title[locale]}</h2></div>{opened ? <Link href={`${roundPath}/reveal/${prompt.position}`} className="inline-flex min-h-11 items-center text-small font-semibold text-action-ink underline-offset-4 hover:underline">{t("view")}</Link> : <form action={openFounderInTheWildRevealAction.bind(null, teamId, roundId, prompt.position)}><button className="min-h-11 rounded-control border border-[#b9a8f0] px-4 py-2 text-small font-semibold text-[#3a2394] focus-visible:ring-2 focus-visible:ring-[#6d49e0]">{t("open")}</button></form>}</article>; })}</section>
    {tally ? <GuessTallyCard round={findGuessTallyForRound(tally, roundId)} summary={tally} partnerName={partnerName} /> : null}
    {allOpened && reveals.length === 5 ? <section className="mt-8 rounded-card border border-[#d9cff8] bg-[#f5f2fe] p-6 sm:p-8"><h2 className="text-2xl font-semibold">{t("debriefTitle")}</h2><p className="mt-3 text-body text-ink-soft">{t("debriefIntro", { same, different: 5 - same })}</p>{round.status === "active" ? <form action={completeFounderInTheWildRoundAction.bind(null, teamId, roundId)} className="mt-6"><button className="min-h-11 rounded-control brand-cta px-5 py-3 text-small font-semibold">{t("complete")}</button></form> : <p className="mt-6 text-small font-semibold text-action-ink">{t("completed")}</p>}</section> : null}
  </main>;
}
