import { NextRequest, NextResponse } from "next/server";
import { normalizeNextPath, readConnectSignupToken, readProfileSignupIntent, readSignupInviteCode, redirectToLoginError } from "@/features/auth/authRedirects";
import { claimSignupInvite } from "@/features/personalInvite/claimInvite";
import { cleanupOversizedAvatarMetadata } from "@/features/auth/authSessionHygiene";
import { syncAuthLanguage } from "@/features/auth/authLanguage";
import { claimConnectSignupIntent } from "@/features/auth/connectSignup";
import { resolvePostAuthRedirectPath } from "@/features/auth/postAuthRedirect";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const nextPath = normalizeNextPath(new URL(request.url).searchParams.get("next"));
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user?.id) {
    return redirectToLoginError(request, "auth_callback_failed", nextPath);
  }

  const connectSignupToken = readConnectSignupToken(new URL(request.url));
  if (connectSignupToken && !(await claimConnectSignupIntent(supabase, connectSignupToken))) {
    return NextResponse.redirect(new URL("/start?status=connect_failed", request.url));
  }

  // Persoenlicher Einladungslink: Herkunft festhalten. Blockiert nie die Anmeldung.
  await claimSignupInvite(supabase, readSignupInviteCode(new URL(request.url)));
  await cleanupOversizedAvatarMetadata(supabase, user);
  await syncAuthLanguage(supabase, await getRequestLocale());
  const destination = await resolvePostAuthRedirectPath(
    supabase,
    nextPath,
    readProfileSignupIntent(new URL(request.url))
  );
  return NextResponse.redirect(new URL(destination, request.url));
}
