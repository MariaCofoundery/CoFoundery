import { CONNECT_PUBLIC_ROLLOUT_ENABLED } from "@/features/connect/connectRollout";
import { openClosedBetaSlug } from "@/features/connect/closedBetaSlug";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { PublicConnectAvatar, PublicConnectShell } from "@/features/connect/PublicConnectShell";
import { getPublicConnectListing } from "@/features/connect/publicConnectData";
import { getConnectBlockState } from "@/features/connect/connectData";
import { formatConnectContentTimeframe, normalizeConnectLocations } from "@/features/connect/connectPresentation";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";
import { PRODUCT_NAME } from "@/features/brand";
import { UserText } from "@/features/ui/UserText";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({ params }: { params: Promise<{ publicSlug: string }> }): Promise<Metadata> {
  if (!CONNECT_PUBLIC_ROLLOUT_ENABLED) return { title: "Connect", robots: { index: false, follow: false } };
  const { publicSlug } = await params;
  const listing = await getPublicConnectListing(await createClient(), publicSlug).catch(() => null);
  if (!listing) return { title: `Connect | ${PRODUCT_NAME}`, robots: { index: false, follow: false } };
  const canonical = `${getPublicAppOrigin()}/connect/l/${listing.public_slug}`;
  return { title: `${listing.title} | ${PRODUCT_NAME} Connect`, description: listing.summary.slice(0, 155), alternates: { canonical }, robots: { index: true, follow: true } };
}

export default async function PublicConnectListingPage({ params }: { params: Promise<{ publicSlug: string }> }) {
  const { publicSlug } = await params;
  if (!CONNECT_PUBLIC_ROLLOUT_ENABLED) return openClosedBetaSlug("l", publicSlug);
  const client = await createClient();
  const [t, locale, listing, auth] = await Promise.all([
    getTranslations("connect"), getLocale(), getPublicConnectListing(client, publicSlug).catch(() => null), getRequestUser(),
  ]);
  if (!listing) notFound();
  const membershipResult = auth.data.user ? await client.rpc("is_network_member") : null;
  const member = membershipResult?.data === true;
  const internalResult = member ? await client.from("network_listings").select("id,owner_user_id").eq("public_slug", listing.public_slug).maybeSingle() : null;
  const internal = internalResult?.data ?? null;
  const own = Boolean(auth.data.user && internal?.owner_user_id === auth.data.user.id);
  const blocked = member && internal && !own ? (await getConnectBlockState(client, internal.owner_user_id)).interaction_blocked : false;
  const locations = normalizeConnectLocations(listing.locations);
  const timeframe = formatConnectContentTimeframe(listing.starts_on, listing.ends_on, locale, { from: t("timeframe.from"), until: t("timeframe.until") });
  const facts = [locations.length ? locations.join(" & ") : null, listing.geographic_scope ? t(`scopes.${listing.geographic_scope}`) : null, listing.remote_mode ? t(`remote.${listing.remote_mode}`) : null, timeframe, listing.venture_stage ? t(`stages.${listing.venture_stage}`) : null].filter(Boolean);
  const returnPath = `/connect/l/${listing.public_slug}`;

  return <PublicConnectShell><main className="mx-auto max-w-3xl px-5 py-10 md:px-8 md:py-14"><article className="rounded-card border border-line bg-surface p-6 shadow-sm md:p-9">
    <p className="text-xs font-semibold text-action-ink">{t(`directions.${listing.direction}`)} · {t(`categories.${listing.category}`)}</p>
    <h1 className="mt-4 text-title font-bold text-balance md:text-display">{listing.title}</h1>
    <section className="mt-8"><h2 className="text-lg font-semibold">{t("detail.what")}</h2><p className="mt-2 whitespace-pre-wrap leading-7 text-ink-soft"><UserText text={listing.summary} /></p></section>
    {listing.topics.length ? <section className="mt-7"><h2 className="font-semibold">{t("detail.topics")}</h2><div className="mt-3 flex flex-wrap gap-2">{listing.topics.map((topic) => <span key={topic} className="rounded-full bg-page px-3 py-1 text-small">{topic}</span>)}</div></section> : null}
    {listing.industries.length ? <section className="mt-7"><h2 className="font-semibold">{t("detail.industries")}</h2><p className="mt-2 text-muted">{listing.industries.join(" · ")}</p></section> : null}
    {facts.length ? <section className="mt-7"><h2 className="font-semibold">{t("detail.framework")}</h2><p className="mt-2 text-muted">{facts.join(" · ")}</p></section> : null}
    <section className="mt-8 rounded-card bg-page p-5"><p className="text-xs font-semibold text-muted">{t("detail.person")}</p><div className="mt-3 flex items-center gap-4"><PublicConnectAvatar src={null} displayName={listing.owner_display_name} className="h-14 w-14" /><div><h2 className="text-xl font-semibold">{listing.owner_display_name}</h2><p className="mt-1 text-small text-muted">{listing.owner_headline}</p>{listing.owner_profile_slug ? <Link href={`/connect/p/${listing.owner_profile_slug}`} className="mt-2 inline-flex font-semibold text-action-ink hover:underline">{t("public.viewProfile")}</Link> : null}</div></div></section>
    <section className="mt-8 border-t border-line pt-6">{own ? <p className="text-small text-muted">{t("public.ownListing")}</p> : blocked ? <p className="text-small text-muted">{t("safety.blockedState")}</p> : member && internal ? <Link href={`/connect/listings/${internal.id}/contact`} className="inline-flex min-h-11 items-center rounded-full bg-action px-5 py-3 text-small font-semibold text-white">{t("contact.cta")}</Link> : <div><p className="text-body text-muted">{t("public.contactRequiresAccess")}</p><div className="mt-4 flex flex-wrap gap-3"><Link href={`/login?next=${encodeURIComponent(returnPath)}`} className="inline-flex min-h-11 items-center rounded-full bg-action px-5 text-small font-semibold text-white">{t("public.login")}</Link><Link href={`/start?intent=connect&next=${encodeURIComponent(returnPath)}`} className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-small font-semibold">{t("public.requestAccess")}</Link></div></div>}</section>
  </article></main></PublicConnectShell>;
}
