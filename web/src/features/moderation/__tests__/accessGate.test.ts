import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { gateRedirect, isGatedPath, parseAccessGate, safeReturnPath } from "@/features/moderation/accessGate";

const ok = { restricted: false, kodexOk: true };

test("Weiche: gesperrt geht vor Kodex, Kodex fuehrt mit Rueckweg zurueck", () => {
  assert.equal(gateRedirect("/dashboard", { restricted: true, kodexOk: false }), "/gesperrt");
  assert.equal(gateRedirect("/teams/abc", { restricted: false, kodexOk: false }), "/kodex?weiter=%2Fteams%2Fabc");
  assert.equal(gateRedirect("/dashboard", ok), null);
  // Ohne Antwort der Datenbank keine Umleitung: lieber einmal zu wenig als ein Konto, das gar nicht mehr hineinkommt.
  assert.equal(gateRedirect("/dashboard", null), null);
});

test("Weiche: Konto, Kodex, gesperrt und Anmelden bleiben immer offen (keine Schleife)", () => {
  for (const path of ["/account", "/kodex", "/gesperrt", "/login", "/start", "/api/account/export", "/blog"]) {
    assert.equal(isGatedPath(path), false, path);
    assert.equal(gateRedirect(path, { restricted: true, kodexOk: false }), null, path);
  }
  for (const path of ["/dashboard", "/messages/x", "/connect", "/moderation", "/advisor/anbieten", "/admin/moderation"]) {
    assert.equal(isGatedPath(path), true, path);
  }
});

test("Rueckweg nach dem Kodex: nur eigene, relative Pfade", () => {
  assert.equal(safeReturnPath("/teams/abc?x=1"), "/teams/abc?x=1");
  for (const bad of ["//evil.example", "/\\evil.example", "https://evil.example", "dashboard", "", undefined, 3, `/${"a".repeat(300)}`]) {
    assert.equal(safeReturnPath(bad), null, String(bad));
  }
});

test("Antwort der Datenbank: nur ausdrueckliches true zaehlt", () => {
  assert.deepEqual(parseAccessGate({ restricted: true, kodex_ok: true }), { restricted: true, kodexOk: true });
  assert.deepEqual(parseAccessGate({ restricted: "yes", kodex_ok: 1 }), { restricted: false, kodexOk: false });
  assert.equal(parseAccessGate(null), null);
});

test("Seitenaufbau und Middleware: Pfad-Header gesetzt, Weiche vor dem Rendern", () => {
  const middleware = readFileSync("src/middleware.ts", "utf8");
  assert.match(middleware, /x-request-path/);
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.match(layout, /get_my_access_gate/);
  assert.match(layout, /gateRedirect\(requestPath, await accessGatePromise\)/);
  assert.match(layout, /redirect\(gateTarget\)/);
});

test("Seite gesperrt: Export, Konto, Abmelden und Einspruch, ohne internen Grund", () => {
  const page = readFileSync("src/app/gesperrt/page.tsx", "utf8");
  assert.match(page, /\/api\/account\/export/);
  assert.match(page, /href="\/account"/);
  assert.match(page, /signOutAction/);
  assert.match(page, /ModerationMessageList/);
  const list = readFileSync("src/features/moderation/ModerationMessageList.tsx", "utf8");
  assert.match(list, /submitModerationAppealAction/);
  assert.doesNotMatch(list, /\.reason\b|reporter/);
});
