import { createHash } from "crypto";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { button, chip, notice } from "@/features/ui/design";
import { EntryFrame } from "@/features/ui/EntryFrame";

/**
 * Einer Organisation beitreten - erst ansehen, dann auf Klick beitreten.
 *
 * HIER WIRD MAN MITGLIED - anders als bei der Einladung an eine begleitete
 * Person, wo nur eine Anfrage entsteht. Wer eine Organisation betritt,
 * entscheidet ueber sich selbst. Genau deshalb muss es eine Entscheidung sein
 * (Phase 12C.0b): Bis dahin machte schon der Seitenaufruf (GET) die Person zum
 * Mitglied - auch eine Link-Vorschau oder ein Prefetch. Jetzt liest der Aufruf
 * nur (get_advisor_org_invite_preview); beigetreten wird ausschliesslich ueber
 * das Formular unten.
 */
type Preview =
  | { state: "open"; org_name: string | null; role: "owner" | "coordinator" | "advisor" | "guest"; inviter_name: string | null; already_member: boolean }
  | { state: "claimed" | "expired" | "revoked" | "unverified" | "unavailable" };

const SUCCESS = "/advisor/organisation";
/** Nach dem Beitritt direkt in die Organisation, der man beigetreten ist: wer mehrere hat, soll nicht in einer anderen landen. */
const successFor = (orgId: unknown) => (typeof orgId === "string" && /^[0-9a-f-]{36}$/i.test(orgId) ? `${SUCCESS}?org=${orgId}&tab=members` : SUCCESS);

export default async function ClaimAdvisorOrgInvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { token } = await params;
  const { error: errorParam } = await searchParams;
  const path = `/invite/advisor-org/${token}`;
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(path)}`);
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const client = await createClient();
  const { data } = await client.rpc("get_advisor_org_invite_preview", { p_token_hash: tokenHash });
  const preview = (data ?? { state: "unavailable" }) as Preview;
  if (preview.state === "claimed") redirect(SUCCESS);

  async function joinAction() {
    "use server";
    const actionClient = await createClient();
    const { data: joinedOrg, error } = await actionClient.rpc("claim_advisor_org_invite", { p_token_hash: tokenHash });
    if (!error) redirect(successFor(joinedOrg));
    // Doppelt abgeschickt: Die erste Einloesung hat schon gegriffen.
    const { data: after } = await actionClient.rpc("get_advisor_org_invite_preview", { p_token_hash: tokenHash });
    if ((after as Preview | null)?.state === "claimed") redirect(SUCCESS);
    redirect(`${path}?error=1`);
  }

  const t = await getTranslations("advisor.org");
  if (preview.state !== "open") {
    const reason =
      preview.state === "expired" || preview.state === "revoked" || preview.state === "unverified"
        ? t(`invitePage.${preview.state}`)
        : t("claimFailedText");
    return (
      <EntryFrame>
        <h1 className="text-title font-bold text-balance text-ink">{t("claimFailedTitle")}</h1>
        <p className="mt-3 text-body text-muted">{reason}</p>
        <a href="/advisor/dashboard" className={button("secondary", "md", "mt-7")}>
          {t("claimFailedCta")}
        </a>
      </EntryFrame>
    );
  }

  const org = preview.org_name ?? "";
  return (
    <EntryFrame>
      <section aria-labelledby="advisor-org-invite-title">
        <h1 id="advisor-org-invite-title" className="text-title font-bold text-balance text-ink">{t("invitePage.title")}</h1>
        <p className="mt-3 text-body text-ink-soft">
          {preview.inviter_name ? t("invitePage.intro", { name: preview.inviter_name, org }) : t("invitePage.introNoInviter", { org })}
        </p>
        <p className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-5 text-body text-ink-soft">
          {t("invitePage.roleLabel")}: <span className={chip("action")}>{t(`roles.${preview.role}`)}</span>
        </p>
        <h2 className="mt-5 text-small font-semibold text-ink">{t("invitePage.meaningTitle")}</h2>
        <p className="mt-1 text-body text-muted">{t("membershipMeaning")}</p>
        {preview.already_member ? <p className="mt-3 text-body text-muted">{t("invitePage.alreadyMember")}</p> : null}
        {errorParam ? <p role="alert" className={`mt-5 ${notice("alert")}`}>{t("invitePage.error")}</p> : null}
        {/* Ein Knopf, ein Formular: Mitglied wird man nur auf diesen Klick. */}
        <div className="mt-7 grid gap-3">
          <form action={joinAction}>
            <button className={button("primary", "md", "w-full")}>{t("invitePage.accept")}</button>
          </form>
          <a href="/advisor/dashboard" className={button("quiet", "sm", "justify-self-center")}>
            {t("invitePage.notNow")}
          </a>
        </div>
      </section>
    </EntryFrame>
  );
}
