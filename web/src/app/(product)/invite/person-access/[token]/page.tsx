import { createHash } from "crypto";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { button, notice } from "@/features/ui/design";
import { EntryFrame } from "@/features/ui/EntryFrame";

/**
 * Eine Einladung zum Personenzugang ansehen - und erst auf Klick annehmen.
 *
 * ANSEHEN IST NICHT ANNEHMEN (Phase 12C.0b). Bis dahin rief diese Seite beim
 * Laden claim_advisor_person_invite auf: Ein Klick auf den Mail-Link, eine
 * Link-Vorschau oder ein Prefetch erzeugte die Anfragen und verbrauchte die
 * Einladung. Jetzt liest der Seitenaufruf nur (get_advisor_person_invite_preview);
 * eingeloest wird ausschliesslich ueber das Formular unten.
 *
 * Auch die Annahme erzeugt nur Anfragen, keine Zugaenge - die Zustimmung faellt
 * danach im Konto, Bereich fuer Bereich.
 *
 * DER TOKEN WIRD NIE GESPEICHERT, nur sein Hash verglichen. Er gilt nur fuer die
 * eingeladene, bestaetigte Adresse; das prueft die Datenbank.
 */
type Preview =
  | { state: "open"; advisor_name: string | null; org_name: string | null; scopes: string[]; note: string | null }
  | { state: "claimed" | "expired" | "revoked" | "self" | "unverified" | "unavailable" };

const SUCCESS = "/account?notice=invite_claimed#person-access";

export default async function ClaimPersonAccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { token } = await params;
  const { error: errorParam } = await searchParams;
  const path = `/invite/person-access/${token}`;
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(path)}`);
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const client = await createClient();
  const { data } = await client.rpc("get_advisor_person_invite_preview", { p_token_hash: tokenHash });
  const preview = (data ?? { state: "unavailable" }) as Preview;
  if (preview.state === "claimed") redirect(SUCCESS);

  async function claimAction() {
    "use server";
    const actionClient = await createClient();
    const { error } = await actionClient.rpc("claim_advisor_person_invite", { p_token_hash: tokenHash });
    if (!error) redirect(SUCCESS);
    // Doppelt abgeschickt: Die erste Einloesung hat schon gegriffen.
    const { data: after } = await actionClient.rpc("get_advisor_person_invite_preview", { p_token_hash: tokenHash });
    if ((after as Preview | null)?.state === "claimed") redirect(SUCCESS);
    redirect(`${path}?error=1`);
  }

  const t = await getTranslations("account.personAccess");
  if (preview.state !== "open") {
    const reason =
      preview.state === "expired" || preview.state === "revoked" || preview.state === "unverified" || preview.state === "self"
        ? t(`invitePage.${preview.state}`)
        : t("claimFailedText");
    return (
      <EntryFrame>
        <h1 className="text-title font-bold text-balance text-ink">{t("claimFailedTitle")}</h1>
        <p className="mt-3 text-body text-muted">{reason}</p>
        <a href="/account#person-access" className={button("secondary", "md", "mt-7")}>
          {t("claimFailedCta")}
        </a>
      </EntryFrame>
    );
  }

  const name = preview.advisor_name ?? t("invitePage.requesterFallback");
  return (
    <EntryFrame>
      <section aria-labelledby="person-access-invite-title">
        <h1 id="person-access-invite-title" className="text-title font-bold text-balance text-ink">{t("invitePage.title")}</h1>
        <p className="mt-3 text-body text-ink-soft">
          {preview.org_name ? t("invitePage.introOrg", { name, org: preview.org_name }) : t("invitePage.intro", { name })}
        </p>
        <h2 className="mt-6 text-small font-semibold text-ink">{t("invitePage.scopesTitle")}</h2>
        <ul className="mt-2 divide-y divide-line border-y border-line">
          {preview.scopes.map((scope) => (
            <li key={scope} className="flex gap-3 py-3">
              <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-glow" />
              <span className="min-w-0">
                <span className="block text-body font-medium text-ink">{t.has(`scopes.${scope}`) ? t(`scopes.${scope}`) : scope}</span>
                {t.has(`scopeHints.${scope}`) ? <span className="mt-0.5 block text-small text-muted">{t(`scopeHints.${scope}`)}</span> : null}
              </span>
            </li>
          ))}
        </ul>
        {preview.note ? (
          <p className="mt-4 text-body text-muted">
            <span className="font-medium text-ink">{t("invitePage.noteLabel")}:</span> {preview.note}
          </p>
        ) : null}
        <p className="mt-4 text-body text-muted">{t("invitePage.whatHappens")}</p>
        <p className="mt-2 text-small text-muted">{t("neverShared")}</p>
        {errorParam ? <p role="alert" className={`mt-5 ${notice("alert")}`}>{t("invitePage.error")}</p> : null}
        {/* Ein Knopf, ein Formular: eingeloest wird nur auf diesen Klick. */}
        <div className="mt-7 grid gap-3">
          <form action={claimAction}>
            <button className={button("primary", "md", "w-full")}>{t("invitePage.accept")}</button>
          </form>
          <a href="/account#person-access" className={button("quiet", "sm", "justify-self-center")}>
            {t("invitePage.notNow")}
          </a>
        </div>
      </section>
    </EntryFrame>
  );
}
