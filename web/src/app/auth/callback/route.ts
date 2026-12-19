import { NextRequest, NextResponse } from "next/server";
import {
  completeAuthRedirectSession,
  normalizeNextPath,
  readConnectSignupToken,
  readProfileSignupIntent,
  readSignupInviteCode,
} from "@/features/auth/authRedirects";
import { syncAuthLanguage } from "@/features/auth/authLanguage";
import { claimConnectSignupIntent } from "@/features/auth/connectSignup";
import { claimSignupInvite } from "@/features/personalInvite/claimInvite";
import { resolvePostAuthRedirectPath } from "@/features/auth/postAuthRedirect";
import { getRequestLocale } from "@/i18n/getLocale";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  return completeAuthRedirectSession(request, supabase, {
    errorCode: "auth_callback_failed",
    onSuccessRedirect: async (nextPath) => {
      const requestUrl = new URL(request.url);
      const connectSignupToken = readConnectSignupToken(requestUrl);
      if (connectSignupToken && !(await claimConnectSignupIntent(supabase, connectSignupToken))) {
        return NextResponse.redirect(new URL("/start?status=connect_failed", request.url));
      }
      // Persoenlicher Einladungslink: Herkunft festhalten. Blockiert nie die Anmeldung.
      await claimSignupInvite(supabase, readSignupInviteCode(requestUrl));
      await syncAuthLanguage(supabase, await getRequestLocale());
      const destination = await resolvePostAuthRedirectPath(
        supabase,
        normalizeNextPath(nextPath),
        readProfileSignupIntent(requestUrl)
      );
      return NextResponse.redirect(new URL(destination, request.url));
    },
  });
}
