import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { type AuthErrorCode, normalizeNextPath } from "@/features/auth/authRedirects";
import { canCreateAccountFromPath, programEntryFromPath } from "@/features/auth/betaAccess";
import { resolvePostAuthRedirectPath } from "@/features/auth/postAuthRedirect";
import { MagicLinkForm } from "@/features/auth/MagicLinkForm";
import { PublicLanguageSwitcher } from "@/features/i18n/PublicLanguageSwitcher";
import { button, notice } from "@/features/ui/design";
import { EntryFrame } from "@/features/ui/EntryFrame";
import { createClient, getRequestUser } from "@/lib/supabase/server";

type AuthT = Awaited<ReturnType<typeof getTranslations>>;

function authErrorMessage(error: string | undefined, t: AuthT) {
  const normalized = (error ?? "").trim() as AuthErrorCode | "";
  if (normalized === "magic_link_failed") {
    return t("login.errors.magicLinkFailed");
  }
  if (normalized === "link_expired") {
    return t("login.errors.linkExpired");
  }
  // Der wichtigste Fall, weil er als einziger NICHT an der Person liegt: Der
  // Link kam ohne Tokens an. Ein neuer Link hilft dann nicht.
  if (normalized === "link_incomplete") {
    return t("login.errors.linkIncomplete");
  }
  if (normalized === "auth_callback_failed") {
    return t("login.errors.authCallbackFailed");
  }
  return error ? t("login.errors.generic") : null;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string; status?: string }>;
}) {
  const params = await searchParams;
  const t = await getTranslations("auth");
  const supabase = await createClient();
  const {
    data: { user },
  } = await getRequestUser();
  const nextPath = normalizeNextPath(params.next);
  const errorMessage = authErrorMessage(params.error, t);
  // Kein Fehler, sondern eine Bestaetigung: "Ueberall abmelden" fuehrt
  // zwangslaeufig hierher, und ohne diesen Satz saehe es aus, als waere man
  // rausgeflogen.
  const noticeMessage =
    params.status === "signed_out_everywhere" ? t("login.status.signedOutEverywhere") : null;
  let shouldCreateUser = canCreateAccountFromPath(nextPath);
  const entry = programEntryFromPath(nextPath);
  let orgInviteOpen = false;
  // Ein GUELTIGER Programmcode oder eine gueltige Programm-Einladung erlaubt, aus diesem
  // Weg ein Konto anzulegen - auch ohne Beta-Zugangscode. Die Datenbank sagt nur ja oder nein.
  if (!shouldCreateUser && entry) {
    const { data } =
      entry.kind === "code"
        ? await supabase.rpc("is_valid_team_program_code", { p_code: entry.value })
        : await supabase.rpc(entry.kind === "advisor-org" ? "is_valid_advisor_org_invite" : "is_valid_team_program_invite", { p_token_hash: entry.value });
    shouldCreateUser = data === true;
    orgInviteOpen = entry.kind === "advisor-org" && data === true;
  }

  if (user) {
    redirect(await resolvePostAuthRedirectPath(supabase, nextPath));
  }

  return (
    <EntryFrame corner={<PublicLanguageSwitcher />}>
      <h1 className="text-title font-bold text-ink">{t("login.title")}</h1>
      <p className="mt-2 text-body text-muted">
        {t("login.subtitle")}{" "}
        {orgInviteOpen ? t("login.orgInviteHint") : shouldCreateUser ? t("login.invitationSignupHint") : t("login.newUserHint")}
      </p>
      {errorMessage ? <p role="alert" className={`mt-4 ${notice("alert")}`}>{errorMessage}</p> : null}
      {noticeMessage ? <p role="status" className={`mt-4 ${notice("ok")}`}>{noticeMessage}</p> : null}
      <div className="mt-7">
        <MagicLinkForm nextPath={nextPath} shouldCreateUser={shouldCreateUser} />
      </div>
      <div className="mt-7 border-t border-line pt-6">
        <Link href={`/start?next=${encodeURIComponent(nextPath)}`} className={button("secondary", "md", "w-full")}>
          {t("login.startWithCode")}
        </Link>
      </div>
    </EntryFrame>
  );
}
