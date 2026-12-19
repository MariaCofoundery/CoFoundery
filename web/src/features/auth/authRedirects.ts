import type { EmailOtpType } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { normalizeSafeInternalPath } from "@/features/auth/safeInternalPath";
import { readConnectSignupToken, readProfileSignupIntent, readSignupInviteCode } from "@/features/auth/signupIntent";
import { INVITE_CODE_PARAM } from "@/features/personalInvite/inviteCode";

export { readConnectSignupToken, readProfileSignupIntent, readSignupInviteCode } from "@/features/auth/signupIntent";

/**
 * Warum die Anmeldung nicht durchging.
 *
 * Bis 15.09.2026 gab es nur "auth_callback_failed" fuer jeden Fall, und die
 * Meldung lautete immer "Die Anmeldung konnte nicht abgeschlossen werden".
 * Damit war ein abgelaufener Link nicht von einem Link zu unterscheiden, der
 * voellig ohne Tokens ankommt - und das sind voellig verschiedene Ursachen:
 * der eine liegt an der Person, der andere an der Konfiguration.
 *
 *   link_expired     Der Link war abgelaufen oder schon benutzt. Ein neuer
 *                    hilft.
 *   link_incomplete  Der Link kam ohne Tokens an. Ein neuer hilft NICHT -
 *                    das deutet darauf, dass die Rueckkehradresse bei
 *                    Supabase nicht freigegeben ist und der Dienst
 *                    stattdessen auf die Site-URL umgeleitet hat.
 */
export type AuthErrorCode =
  | "magic_link_failed"
  | "auth_callback_failed"
  | "link_expired"
  | "link_incomplete";

/** Supabase-Fehlercodes, die einen abgelaufenen oder benutzten Link bedeuten. */
const EXPIRED_LINK_CODES = ["otp_expired", "access_denied", "otp_disabled"];

function classifyCallbackError(
  message: string | null,
  requestUrl: URL,
  fallback: AuthErrorCode
): AuthErrorCode {
  const supabaseCode = requestUrl.searchParams.get("error_code") ?? "";
  if (EXPIRED_LINK_CODES.includes(supabaseCode)) return "link_expired";
  if (/expired|already been used|invalid/i.test(message ?? "")) return "link_expired";
  // Der Aufrufer bestimmt, was uebrig bleibt - /auth/confirm und
  // /auth/callback duerfen sich unterschiedlich melden.
  return fallback;
}
const AUTH_CALLBACK_SESSION_STORAGE_KEY = "cofoundery.auth.callback.tokens";
type AuthSessionLikeClient = {
  auth: {
    exchangeCodeForSession: (code: string) => Promise<{ error: { message?: string | null } | null }>;
    verifyOtp: (params: {
      token_hash: string;
      type: EmailOtpType;
    }) => Promise<{ error: { message?: string | null } | null }>;
    getUser: () => Promise<{
      data: { user: { id: string } | null };
      error: { message?: string | null } | null;
    }>;
  };
};

export function normalizeNextPath(value: string | null | undefined, fallback = "/dashboard") {
  return normalizeSafeInternalPath(value, fallback);
}

function readNestedNextPath(rawUrl: string | null | undefined) {
  const trimmed = (rawUrl ?? "").trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    return url.searchParams.get("next");
  } catch {
    return null;
  }
}

export function readAuthNextPath(requestUrl: URL, fallback = "/dashboard") {
  return normalizeNextPath(
    requestUrl.searchParams.get("next") ??
      readNestedNextPath(requestUrl.searchParams.get("redirect_to")) ??
      readNestedNextPath(requestUrl.searchParams.get("redirectTo")),
    fallback
  );
}

export function redirectToNextPath(request: NextRequest, nextPath: string) {
  return NextResponse.redirect(new URL(normalizeNextPath(nextPath), request.url));
}

export function redirectToLoginError(
  request: NextRequest,
  error: AuthErrorCode,
  nextPath?: string
) {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("error", error);

  const normalizedNext = normalizeNextPath(nextPath, "");
  if (normalizedNext) {
    loginUrl.searchParams.set("next", normalizedNext);
  }

  return NextResponse.redirect(loginUrl);
}

export function buildAuthCallbackClientBridgeResponse(
  request: NextRequest,
  nextPath: string,
  errorCode: AuthErrorCode
) {
  const clientUrl = new URL("/auth/callback/client", request.url);
  clientUrl.searchParams.set("next", normalizeNextPath(nextPath));
  const requestUrl = new URL(request.url);
  const connectSignupToken = readConnectSignupToken(requestUrl);
  const profileSignupIntent = readProfileSignupIntent(requestUrl);
  if (connectSignupToken) clientUrl.searchParams.set("network_signup_token", connectSignupToken);
  if (profileSignupIntent) clientUrl.searchParams.set("profile_signup_intent", profileSignupIntent);
  // Der persoenliche Einladungscode muss diesen Umweg ueberstehen, sonst geht die Herkunft verloren.
  const signupInviteCode = readSignupInviteCode(requestUrl);
  if (signupInviteCode) clientUrl.searchParams.set(INVITE_CODE_PARAM, signupInviteCode);

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("error", errorCode);
  loginUrl.searchParams.set("next", normalizeNextPath(nextPath));

  const html = `<!doctype html>
<html lang="de">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Authentifizierung wird abgeschlossen</title>
  </head>
  <body style="margin:0;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f8fafc;color:#0f172a;">
    <main style="min-height:100vh;display:grid;place-items:center;padding:24px;">
      <section style="max-width:440px;width:100%;background:#fff;border:1px solid rgba(148,163,184,.28);border-radius:20px;padding:28px;box-shadow:0 18px 40px rgba(15,23,42,.06);">
        <p style="margin:0 0 10px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#64748b;">Authentifizierung</p>
        <h1 style="margin:0 0 12px;font-size:24px;line-height:1.2;">Anmeldung wird abgeschlossen</h1>
        <p style="margin:0;color:#475569;font-size:14px;line-height:1.7;">
          Einen Moment bitte. Wir übernehmen deinen Login und leiten dich direkt weiter.
        </p>
      </section>
    </main>
	    <script>
	      (function () {
	        var hash = window.location.hash ? new URLSearchParams(window.location.hash.slice(1)) : null;
	        var query = window.location.search ? new URLSearchParams(window.location.search.slice(1)) : null;
	        var getParam = function (key) {
	          return (hash && hash.get(key)) || (query && query.get(key)) || "";
	        };
	        var accessToken = getParam("access_token");
	        var refreshToken = getParam("refresh_token");
	        if (!accessToken || !refreshToken) {
	          window.location.replace(${JSON.stringify(loginUrl.toString())});
	          return;
	        }

	        try {
	          window.sessionStorage.setItem(
	            ${JSON.stringify(AUTH_CALLBACK_SESSION_STORAGE_KEY)},
	            JSON.stringify({ accessToken: accessToken, refreshToken: refreshToken })
	          );
	        } catch (error) {
	          window.location.replace(${JSON.stringify(loginUrl.toString())});
	          return;
	        }

	        var target = new URL(${JSON.stringify(clientUrl.toString())});
	        window.location.replace(target.toString());
	      })();
	    </script>
  </body>
</html>`;

  return new NextResponse(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export async function completeAuthRedirectSession(
  request: NextRequest,
  supabase: AuthSessionLikeClient,
  options?: {
    errorCode?: AuthErrorCode;
    onSuccessRedirect?: (nextPath: string) => Promise<NextResponse> | NextResponse;
  }
) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const type = requestUrl.searchParams.get("type") as EmailOtpType | null;
  const nextPath = readAuthNextPath(requestUrl);
  const errorCode = options?.errorCode ?? "auth_callback_failed";

  let error: string | null = null;
  if (code) {
    const result = await supabase.auth.exchangeCodeForSession(code);
    error = result.error?.message ?? null;
  } else if (tokenHash && type) {
    const result = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    error = result.error?.message ?? null;
  } else if (
    requestUrl.searchParams.get("error") ||
    requestUrl.searchParams.get("error_code") ||
    requestUrl.searchParams.get("error_description")
  ) {
    error =
      requestUrl.searchParams.get("error_description") ??
      requestUrl.searchParams.get("error") ??
      requestUrl.searchParams.get("error_code");
  } else {
    const existingSession = await supabase.auth.getUser();
    if (existingSession.error || !existingSession.data.user) {
      // Hier ist noch offen, ob Tokens im Hash stehen - das sieht nur der
      // Browser. Die Bruecke entscheidet: findet sie keine, war der Link
      // unvollstaendig, und ein neuer Link wuerde daran nichts aendern.
      return buildAuthCallbackClientBridgeResponse(request, nextPath, "link_incomplete");
    }
  }

  if (error) {
    return redirectToLoginError(request, classifyCallbackError(error, requestUrl, errorCode), nextPath);
  }

  if (options?.onSuccessRedirect) {
    return options.onSuccessRedirect(nextPath);
  }

  return redirectToNextPath(request, nextPath);
}
