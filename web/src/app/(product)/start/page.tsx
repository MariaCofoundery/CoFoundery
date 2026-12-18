import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { authLanguageMetadata } from "@/features/auth/authLanguage";
import { authRateLimit } from "@/features/auth/authRateLimit";
import { normalizeNextPath } from "@/features/auth/authRedirects";
import {
  BETA_ACCESS_REQUEST_EMAIL,
  getBetaAccessRequestHref,
  getAllowedBetaCodes,
  isValidBetaAccessCode,
} from "@/features/auth/betaAccess";
import { EmailCodeForm } from "@/features/auth/EmailCodeForm";
import {
  PENDING_EMAIL_COOKIE,
  PENDING_EMAIL_MAX_AGE,
} from "@/features/auth/pendingEmailCookie";
import { resolvePostAuthRedirectPath } from "@/features/auth/postAuthRedirect";
import { LAST_PLACE_COOKIE, resumablePath } from "@/features/navigation/lastPlace";
import { getRequestLocale } from "@/i18n/getLocale";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";
import { signOutAction } from "@/app/(product)/dashboard/actions";
import { createClient, getRequestUser } from "@/lib/supabase/server";
import { button, FIELD, FIELD_LABEL, notice } from "@/features/ui/design";
import { EntryFrame } from "@/features/ui/EntryFrame";
import { PublicLanguageSwitcher } from "@/features/i18n/PublicLanguageSwitcher";

/**
 * Die Anmeldung fragt nur noch nach E-Mail und Code.
 *
 * Bis 18.09.2026 stand hier die Wahl Founder / Advisor / Connect - neben dem
 * Beta-Code, bevor irgendwer irgendetwas vom Produkt gesehen hatte. Sie stand
 * dort aus einem technischen Grund: Wer nur ins Netzwerk wollte, brauchte
 * einen an die E-Mail gebundenen Token, damit der Callback die Mitgliedschaft
 * ohne Produktrolle anlegen konnte.
 *
 * Diesen Zwang gibt es nicht mehr (`join_network_as_member`). Die Frage steht
 * jetzt hinter dem Magic Link, wo man Ruhe hat und sieht, was sich mit jeder
 * Antwort oeffnet - und wo sie zum ersten Mal auch Menschen gestellt wird,
 * die nur ins Netzwerk wollen.
 *
 * Die Token-Mechanik bleibt LESEND bestehen: Magic Links, die gerade
 * unterwegs sind, tragen sie noch.
 */
function buildStartHref(status: string, nextPath: string) {
  const params = new URLSearchParams({
    status,
    next: normalizeNextPath(nextPath),
  });
  return `/start?${params.toString()}`;
}

type AuthT = Awaited<ReturnType<typeof getTranslations>>;

function statusMessage(status: string | undefined, t: AuthT) {
  if (status === "sent") {
    return {
      tone: "neutral" as const,
      text: t("start.status.sent"),
    };
  }

  if (status === "invalid") {
    return {
      tone: "error" as const,
      text: t("start.status.invalid"),
    };
  }

  if (status === "not_configured") {
    return {
      tone: "error" as const,
      text: t("start.status.notConfigured"),
    };
  }

  // Der Bestaetigungsweg leitet bei einem fehlgeschlagenen Connect-Beitritt
  // hierher (/auth/confirm). Beim Entschlacken dieser Seite am 18.09.2026 ist
  // der Zweig mitgegangen, obwohl der Weg dorthin geblieben ist - die Meldung
  // lief seitdem ins Leere und die Person stand ohne Erklaerung da.
  if (status === "connect_failed") {
    return {
      tone: "error" as const,
      text: t("start.status.connectFailed"),
    };
  }

  if (status === "rate_limited" || status === "cooldown") {
    return {
      tone: "error" as const,
      text: t(status === "cooldown" ? "start.status.cooldown" : "start.status.rateLimited"),
    };
  }

  if (status === "send_failed") {
    return {
      tone: "error" as const,
      text: t("start.status.sendFailed"),
    };
  }

  return null;
}

export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; status?: string }>;
}) {
  const params = await searchParams;
  const t = await getTranslations("auth");
  const supabase = await createClient();
  const {
    data: { user },
  } = await getRequestUser();
  const nextPath = normalizeNextPath(params.next);
  const message = statusMessage(params.status, t);
  const pendingEmail = (await cookies()).get(PENDING_EMAIL_COOKIE)?.value ?? null;

  if (user) {
    // Die App auf dem Startbildschirm oeffnet dort, wo man zuletzt war - nur ohne eigenes Ziel (lastPlace.ts).
    const lastPlace = params.next ? null : resumablePath((await cookies()).get(LAST_PLACE_COOKIE)?.value);
    if (lastPlace) redirect(lastPlace);
    const destination = await resolvePostAuthRedirectPath(supabase, nextPath);
    if (destination !== "/start") redirect(destination);
    // Angemeldet, aber noch keinem Bereich zugeordnet (kein Founder, kein Advisor, kein Connect): hier stand bisher das
    // Anmeldeformular fuer jemanden, der schon angemeldet ist. Jetzt sagt die Seite, wo man steht, und bietet zwei Wege an.
    return (
      <EntryFrame>
        <h1 className="text-title font-bold text-balance text-ink">{t("start.signedIn.title")}</h1>
        <p className="mt-3 text-body text-muted">{t("start.signedIn.text")}</p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <a href={getBetaAccessRequestHref()} className={button("primary")}>{t("start.signedIn.contact")}</a>
          <Link href="/account" className={button("secondary")}>{t("start.signedIn.account")}</Link>
          <form action={signOutAction}><button type="submit" className={button("quiet")}>{t("start.signedIn.signOut")}</button></form>
        </div>
      </EntryFrame>
    );
  }

  async function sendStartMagicLinkAction(formData: FormData) {
    "use server";

    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const code = String(formData.get("betaCode") ?? "");
    const redirectNextPath = normalizeNextPath(String(formData.get("nextPath") ?? "/dashboard"));

    // Ohne konfigurierte Codes ist JEDER Code ungueltig - und die Meldung
    // sagte dann "Bitte pruefe deine Angaben", obwohl an den Angaben nichts
    // falsch war. Das ist die Art Fehler, bei der man sich selbst die Schuld
    // gibt und weiterprobiert. Der Fall bekommt eine eigene Meldung.
    if (getAllowedBetaCodes().length === 0) {
      redirect(buildStartHref("not_configured", redirectNextPath));
    }

    if (!email || !email.includes("@") || !isValidBetaAccessCode(code)) {
      redirect(buildStartHref("invalid", redirectNextPath));
    }

    const origin = getPublicAppOrigin();
    const redirectTo = new URL("/auth/callback", `${origin}/`);
    redirectTo.searchParams.set("next", redirectNextPath);

    const startClient = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          detectSessionInUrl: false,
          flowType: "implicit",
          persistSession: false,
        },
      }
    );

    const { error } = await startClient.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: redirectTo.toString(),
        shouldCreateUser: true,
        // Gilt nur fuer ein neu angelegtes Konto - dann kommt schon die erste
        // Mail in der Sprache, in der jemand die Seite gerade sieht.
        data: authLanguageMetadata(await getRequestLocale()),
      },
    });

    if (error) {
      const limit = authRateLimit(error);
      redirect(buildStartHref(limit ? (limit.kind === "cooldown" ? "cooldown" : "rate_limited") : "send_failed", redirectNextPath));
    }

    // Damit das Codefeld nach der Weiterleitung weiss, wen es fragt. Im Cookie
    // und nicht in der Adresszeile - siehe pendingEmailCookie.ts.
    (await cookies()).set(PENDING_EMAIL_COOKIE, email, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: PENDING_EMAIL_MAX_AGE,
      path: "/",
    });

    redirect(buildStartHref("sent", redirectNextPath));
  }

  return (
    <EntryFrame corner={<PublicLanguageSwitcher />}>
      <h1 className="text-title font-bold text-balance text-ink">{t("start.title")}</h1>
      <p className="mt-2 text-body text-muted">
        {t("start.subtitle")} {t("start.existingAccess")}
      </p>
      {message ? (
        <p role={message.tone === "error" ? "alert" : "status"} className={`mt-4 ${notice(message.tone === "error" ? "alert" : "neutral")}`}>
          {message.text}
        </p>
      ) : null}
      <form action={sendStartMagicLinkAction} className="mt-7 grid gap-3">
        <input type="hidden" name="nextPath" value={nextPath} />
        <label htmlFor="start-email" className={FIELD_LABEL}>
          {t("start.emailLabel")}
        </label>
        <input id="start-email" name="email" type="email" required placeholder={t("start.emailPlaceholder")} className={FIELD} />
        <label htmlFor="beta-code" className={`mt-2 ${FIELD_LABEL}`}>
          {t("start.codeLabel")}
        </label>
        <input id="beta-code" name="betaCode" type="text" required placeholder={t("start.codePlaceholder")} className={FIELD} />
        <button type="submit" className={button("primary", "md", "mt-2 w-full")}>
          {t("start.submit")}
        </button>
      </form>

      {/* Der Code ist der zweite Weg und steht deshalb unter dem ersten. Er
          erscheint, sobald eine Mail unterwegs ist - vorher gibt es nichts
          einzutippen, und ein leeres Feld waere nur eine Frage mehr. */}
      {pendingEmail ? <EmailCodeForm defaultEmail={pendingEmail} nextPath={nextPath} /> : null}

      <div className="mt-7 grid gap-3 border-t border-line pt-6 sm:grid-cols-2">
        <Link href={`/login?next=${encodeURIComponent(nextPath)}`} className={button("secondary")}>
          {t("start.loginLink")}
        </Link>
        <a href={getBetaAccessRequestHref()} className={button("secondary")}>
          {t("start.requestAccess")}
        </a>
      </div>
      <p className="mt-3 text-small text-muted">{BETA_ACCESS_REQUEST_EMAIL}</p>
    </EntryFrame>
  );
}
