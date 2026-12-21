import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PublicLanguageSwitcher } from "@/features/i18n/PublicLanguageSwitcher";
import { KODEX_TEXT_VERSION } from "@/features/kodex/kodex";
import { KodexList } from "@/features/kodex/KodexList";
import { safeReturnPath } from "@/features/moderation/accessGate";
import { acceptKodexOnPageAction } from "@/features/personalInvite/entryActions";
import { hasAcceptedKodex } from "@/features/personalInvite/inviteLinkData";
import { EntryFrame } from "@/features/ui/EntryFrame";
import { button, notice } from "@/features/ui/design";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/**
 * Der Kodex zum Nachlesen - ohne Anmeldung, verlinkt auf der Einladungsseite und im Einstieg.
 * Wer angemeldet ist und ihn noch nicht bestaetigt hat (bestehende Konten), kann es hier tun.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("common.kodex");
  return { title: t("metaTitle") };
}

export default async function KodexPage({ searchParams }: { searchParams: Promise<{ status?: string; weiter?: string }> }) {
  const [t, tPage, params, auth] = await Promise.all([
    getTranslations("common.kodex"),
    getTranslations("invite.personal.kodexPage"),
    searchParams,
    getRequestUser(),
  ]);
  const user = auth.data.user;
  const accepted = user ? await hasAcceptedKodex(await createClient(), KODEX_TEXT_VERSION) : true;
  // Ueber die Kodex-Pflicht hierher geleitet (Seitenaufbau): nach der Bestaetigung geht es dorthin zurueck.
  const back = safeReturnPath(params.weiter);

  return (
    <EntryFrame corner={<PublicLanguageSwitcher />}>
      <h1 className="text-title font-bold text-balance text-ink">{t("title")}</h1>
      <p className="mt-3 text-lead text-ink-soft">{user && !accepted && back ? tPage("gateIntro") : t("intro")}</p>
      {params.status === "accepted" ? (
        <p role="status" className={`mt-4 ${notice("ok")}`}>
          {tPage("accepted")}
        </p>
      ) : null}
      {params.status === "error" ? (
        <p role="alert" className={`mt-4 ${notice("alert")}`}>
          {tPage("error")}
        </p>
      ) : null}
      <div className="mt-7 rounded-card border border-line bg-surface p-5 md:p-6">
        <KodexList />
      </div>
      {user && !accepted ? (
        <form action={acceptKodexOnPageAction} className="mt-6 grid gap-2">
          {back ? <input type="hidden" name="weiter" value={back} /> : null}
          <p className="text-small text-muted">{tPage("signedInAccept")}</p>
          <button type="submit" className={button("primary", "md", "w-full")}>
            {t("accept")}
          </button>
        </form>
      ) : null}
      {user && (accepted || params.status === "accepted") ? (
        <Link href={back ?? "/dashboard"} className={button("secondary", "md", "mt-6 w-full")}>
          {t("toStart")}
        </Link>
      ) : null}
      <p className="mt-5 text-small text-muted">{t("version")}</p>
    </EntryFrame>
  );
}
