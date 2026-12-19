import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { readSignupInviteCode } from "@/features/auth/signupIntent";
import { INVITE_CODE_PARAM, invitePath, normalizeInviteCode, startPathWithInvite } from "@/features/personalInvite/inviteCode";

const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

test("codes are cleaned up like people type them, and anything else is no code", () => {
  assert.equal(normalizeInviteCode("k7qm-4hxp"), "K7QM4HXP");
  assert.equal(normalizeInviteCode(" K7QM 4HXP "), "K7QM4HXP");
  assert.equal(normalizeInviteCode("K7QM4HX"), null, "too short");
  assert.equal(normalizeInviteCode("K7QM4HXPA"), null, "too long");
  assert.equal(normalizeInviteCode("O0IL1QMP"), null, "ambiguous characters are never part of a code");
  assert.equal(normalizeInviteCode(null), null);
  assert.equal(invitePath("K7QM4HXP"), "/e/K7QM4HXP");
  assert.equal(startPathWithInvite("K7QM4HXP"), "/start?invite=K7QM4HXP");
});

test("the code is read from the sign-in link, directly or nested in redirect_to", () => {
  assert.equal(readSignupInviteCode(new URL(`https://x.test/auth/callback?${INVITE_CODE_PARAM}=k7qm4hxp`)), "K7QM4HXP");
  const nested = encodeURIComponent(`https://x.test/auth/callback?next=%2Fdashboard&${INVITE_CODE_PARAM}=K7QM4HXP`);
  assert.equal(readSignupInviteCode(new URL(`https://x.test/auth/confirm?redirect_to=${nested}`)), "K7QM4HXP");
  assert.equal(readSignupInviteCode(new URL("https://x.test/auth/callback?next=%2F")), null);
});

test("every way back from the email claims the invitation, and none of them can block the sign-in", () => {
  for (const file of ["src/app/auth/callback/route.ts", "src/app/auth/confirm/route.ts", "src/app/auth/landing/route.ts"]) {
    assert.match(read(file), /await claimSignupInvite\(supabase, readSignupInviteCode\(/u, file);
  }
  assert.match(read("src/features/auth/emailCodeActions.ts"), /await claimSignupInvite\(supabase, normalizeInviteCode\(input\.inviteCode\)\)/u);
  const claim = read("src/features/personalInvite/claimInvite.ts");
  assert.match(claim, /catch \{\s*return false;/u, "a failed claim only returns false");
  assert.doesNotMatch(claim, /throw /u);
});

test("the code survives the browser bridge and the number-code form", () => {
  assert.match(read("src/features/auth/authRedirects.ts"), /clientUrl\.searchParams\.set\(INVITE_CODE_PARAM, signupInviteCode\)/u);
  const client = read("src/app/auth/callback/client/page.tsx");
  assert.match(client, /params\.set\(INVITE_CODE_PARAM, inviteCode\)/u);
  assert.match(client, /buildAuthLandingHref\(nextPath, connectSignupToken, profileSignupIntent, inviteCode\)/u);
  assert.match(read("src/features/auth/EmailCodeForm.tsx"), /verifyEmailCodeAction\(\{ email, token, nextPath, inviteCode \}\)/u);
});

test("with a valid invitation the start page drops the beta code, without one it still asks for it", () => {
  const start = read("src/app/(product)/start/page.tsx");
  assert.match(start, /check_invite_code_for_signup/u);
  assert.match(start, /invitedOk = inviteState === "ok"/u);
  assert.match(start, /!\(invitedOk \|\| isValidBetaAccessCode\(code\)\)/u, "without a valid invitation the beta code is still required");
  assert.match(start, /\{inviteCode \? null : \(/u, "the beta field disappears only with a valid invitation");
  assert.match(start, /redirectTo\.searchParams\.set\(INVITE_CODE_PARAM, submittedInviteCode\)/u);
  assert.match(start, /<EmailCodeForm defaultEmail=\{pendingEmail\} nextPath=\{nextPath\} inviteCode=\{inviteCode\} \/>/u);
  assert.doesNotMatch(start, /cookies\(\)\)\.set\([^)]*invite/iu, "no cookie for the invitation");
});

test("the invitation page leaks nothing: no search engines, no referrer, invalid links look like the start page", () => {
  const page = read("src/app/e/[code]/page.tsx");
  assert.match(page, /robots: \{ index: false, follow: false \}/u);
  assert.match(page, /referrer: "no-referrer"/u);
  assert.match(page, /if \(!invite\) redirect\("\/start"\)/u);
  assert.match(read("src/features/personalInvite/inviteLanding.ts"), /openInviteLanding\(client, code, false\)/u, "the start page counts no second click");
});

test("the promise on the invitation page matches what inviters can see", () => {
  for (const locale of ["de", "en"]) {
    const messages = JSON.parse(read(`messages/${locale}/invite.json`)) as { personal: { landing: Record<string, string> } };
    const landing = messages.personal.landing;
    assert.ok(landing.privacyNamed.length > 0 && landing.privacyAnonymous.length > 0, locale);
  }
  const migration = read("../supabase/migrations/20270626120000_invite_links_signup_source.sql");
  assert.match(migration, /jsonb_build_object\('clicks', v_clicks, 'signups', case when v_signups >= 3 then v_signups end\)/u);
});
