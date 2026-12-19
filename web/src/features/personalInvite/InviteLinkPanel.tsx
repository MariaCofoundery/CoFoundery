import { getTranslations } from "next-intl/server";
import { InviteLinkBox } from "@/features/personalInvite/InviteLinkBox";
import { invitePath } from "@/features/personalInvite/inviteCode";
import type { MyInviteLink } from "@/features/personalInvite/inviteLinkData";
import { NameVisibilityToggle } from "@/features/personalInvite/NameVisibilityToggle";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";

/**
 * Link, Namensschalter und die zwei Zahlen - der Inhalt der Karte "Dein Einladungslink". Der Inhalt ist auf allen
 * Seiten derselbe (Konto, Startseite, Advisor-Einladen).
 *
 * Die Zahlen sind die ganze Rueckmeldung: Klicks immer, Anmeldungen erst ab drei (sonst steht der Hinweis). Namen und
 * "aktiv geworden" gibt es hier nicht und nirgends fuer Einladende (Datenschutzpruefung 18.12.2026).
 *
 * `copyOnly`: nur Kopieren (die zweite Karte auf der Advisor-Seite hat denselben Link, braucht aber nicht alles zweimal).
 */
export async function InviteLinkPanel({ link, copyOnly = false, withStats = true }: { link: MyInviteLink; copyOnly?: boolean; withStats?: boolean }) {
  const t = await getTranslations("invite.personal.link");
  if (link.state === "paused") return <p className="text-small text-muted">{t("paused")}</p>;
  if (link.state === "disabled") return <p className="text-small text-muted">{t("disabled")}</p>;
  if (link.state !== "ok") return <p className="text-small text-muted">{t("error")}</p>;

  const url = `${getPublicAppOrigin()}${invitePath(link.code)}`;
  const display = url.replace(/^https?:\/\//u, "");

  return (
    <div className="grid gap-3">
      <InviteLinkBox
        url={url}
        display={display}
        copyOnly={copyOnly}
        labels={{
          copy: t("copy"),
          copied: t("copied"),
          share: t("share"),
          shareTitle: t("shareTitle"),
          shareText: t("shareText"),
          failed: t("copyFailed"),
        }}
      />
      {copyOnly ? null : <NameVisibilityToggle showName={link.showName} label={t("nameSwitch")} offHint={t("nameSwitchOff")} failed={t("nameSwitchFailed")} />}
      {withStats ? (
        <div className="grid gap-2 sm:grid-cols-[auto_minmax(0,1fr)]">
          <div className="rounded-control bg-page px-3.5 py-2.5">
            <p className="text-title font-bold leading-tight text-ink">{link.clicks}</p>
            <p className="text-small text-muted">{t("clicks")}</p>
          </div>
          <div className="rounded-control bg-page px-3.5 py-2.5">
            {link.signups !== null ? (
              <>
                <p className="text-title font-bold leading-tight text-ink">{link.signups}</p>
                <p className="text-small text-muted">{t("signups")}</p>
              </>
            ) : (
              <p className="text-small text-muted">{t("signupsHidden")}</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
