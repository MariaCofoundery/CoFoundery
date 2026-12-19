import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PublicLanguageSwitcher } from "@/features/i18n/PublicLanguageSwitcher";
import { normalizeInviteCode, startPathWithInvite } from "@/features/personalInvite/inviteCode";
import { loadInviteLanding } from "@/features/personalInvite/inviteLanding";
import { EntryFrame } from "@/features/ui/EntryFrame";
import { button } from "@/features/ui/design";
import { createClient, getRequestUser } from "@/lib/supabase/server";

/**
 * Die Einladungsseite hinter einem persoenlichen Link (Etappe 1).
 *
 * Sie zeigt, wer einlaedt (nur mit eingeschalteter Namensanzeige), zwei Saetze zu Made2Found und den Weg zum Konto.
 * Der Code reist ueber die Adresse auf /start weiter - kein Cookie.
 *
 * DATENSCHUTZ: Ungueltige, gesperrte und ruhende Links sehen gleich aus und fuehren zur normalen Startseite. Die Adresse
 * wird nicht an andere Seiten weitergegeben (referrer: no-referrer), und die Seite steht in keiner Suchmaschine.
 * Der Satz unten ist ein Versprechen und muss stimmen: Einladende sehen nur Klicks und Anmeldungen (ab drei),
 * nie, was jemand hier tut (get_my_invite_stats).
 */
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("invite.personal.landing");
  return { title: t("metaTitle"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

const POINTS = ["point1", "point2", "point3"] as const;

export default async function PersonalInvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code: rawCode } = await params;
  const code = normalizeInviteCode(rawCode);
  if (!code) redirect("/start");

  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    invite,
  ] = await Promise.all([getRequestUser(), loadInviteLanding(supabase, code)]);
  if (!invite) redirect("/start");

  const t = await getTranslations("invite.personal.landing");
  const name = invite.name;

  return (
    <EntryFrame corner={<PublicLanguageSwitcher />}>
      <span aria-hidden="true" className="grid h-14 w-14 place-items-center rounded-full bg-action-soft text-[22px] font-bold text-action-ink">
        {name ? (
          name.slice(0, 1).toUpperCase()
        ) : (
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="8" r="3.4" />
            <path d="M5 19.5c.7-3.6 3.6-5.5 7-5.5s6.3 1.9 7 5.5" />
          </svg>
        )}
      </span>
      <h1 className="mt-5 text-title font-bold text-balance text-ink">{name ? t("titleNamed", { name }) : t("titleAnonymous")}</h1>
      <p className="mt-3 text-lead text-ink-soft">{t("lead")}</p>

      <ul className="mt-6 grid gap-3">
        {POINTS.map((key) => (
          <li key={key} className="flex items-start gap-3">
            <span aria-hidden="true" className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ok-soft text-ok">
              <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 10.5l4 4 8-9" />
              </svg>
            </span>
            <span className="text-body text-ink">{t(key)}</span>
          </li>
        ))}
      </ul>

      {user ? (
        <div className="mt-8 rounded-card border border-line bg-surface p-4">
          <p className="text-body font-semibold text-ink">{invite.own ? t("ownTitle") : t("signedInText")}</p>
          {invite.own ? <p className="mt-1 text-small text-muted">{t("ownText")}</p> : null}
          <Link href="/dashboard" className={button("secondary", "md", "mt-4")}>
            {t("toDashboard")}
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-2">
          <Link href={startPathWithInvite(code)} className={button("primary", "md", "w-full")}>
            {t("create")}
          </Link>
          <Link href="/login" className={button("quiet", "md", "w-full")}>
            {t("haveAccount")}
          </Link>
        </div>
      )}

      <p className="mt-6 rounded-card border border-line bg-surface p-4 text-small text-muted">
        {name ? t("privacyNamed", { name }) : t("privacyAnonymous")}
      </p>

      <nav className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-small">
        <Link href="/kodex" className="font-semibold text-action-ink underline-offset-4 hover:underline">
          {t("kodex")}
        </Link>
        <Link href="/datenschutz" className="text-muted underline-offset-4 hover:underline">
          {t("privacy")}
        </Link>
        <Link href="/impressum" className="text-muted underline-offset-4 hover:underline">
          {t("imprint")}
        </Link>
      </nav>
    </EntryFrame>
  );
}
