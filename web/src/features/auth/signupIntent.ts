import { INVITE_CODE_PARAM, normalizeInviteCode } from "@/features/personalInvite/inviteCode";

const CONNECT_SIGNUP_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

function readNestedParam(rawUrl: string | null | undefined, name: string) {
  const trimmed = (rawUrl ?? "").trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed).searchParams.get(name);
  } catch {
    return null;
  }
}

export function readConnectSignupToken(requestUrl: URL) {
  const value =
    requestUrl.searchParams.get("network_signup_token") ??
    readNestedParam(requestUrl.searchParams.get("redirect_to"), "network_signup_token") ??
    readNestedParam(requestUrl.searchParams.get("redirectTo"), "network_signup_token");
  const token = value?.trim() ?? "";
  return CONNECT_SIGNUP_TOKEN_PATTERN.test(token) ? token : null;
}

/** Der persoenliche Einladungscode, mit dem jemand ueber /e/<code> und /start gekommen ist (Etappe 1). */
export function readSignupInviteCode(requestUrl: URL) {
  return normalizeInviteCode(
    requestUrl.searchParams.get(INVITE_CODE_PARAM) ??
      readNestedParam(requestUrl.searchParams.get("redirect_to"), INVITE_CODE_PARAM) ??
      readNestedParam(requestUrl.searchParams.get("redirectTo"), INVITE_CODE_PARAM)
  );
}

export function readProfileSignupIntent(requestUrl: URL) {
  const value =
    requestUrl.searchParams.get("profile_signup_intent") ??
    readNestedParam(requestUrl.searchParams.get("redirect_to"), "profile_signup_intent") ??
    readNestedParam(requestUrl.searchParams.get("redirectTo"), "profile_signup_intent");
  return value === "advisor" ? "advisor" as const : value === "founder" ? "founder" as const : null;
}
