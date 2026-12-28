import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

// Seit 28.12.2026 gibt es nur noch das Teilen des Arbeitsprofils (share_workstyle_product). Die Wege fuer das
// fruehere Profil und die Vorhaben-Fassung v1 (direkt in alignment_shares schreiben) sind entfernt.

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : files(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });

test("die alten Teilen-Wege fuer Profil und Vorhaben v1 sind weg", () => {
  for (const name of ["shareData.ts", "shareActions.ts", "ShareForm.tsx", "reportData.ts"]) {
    assert.equal(existsSync(join("src/features/instruments/align", name)), false, name);
  }
});

test("Freigaben schreibt nur noch die Datenbankfunktion, die App liest sie nur", () => {
  for (const path of files("src")) {
    const code = readFileSync(path, "utf8");
    assert.doesNotMatch(code, /from\("alignment_share(s|_hidden_blocks)"\)\s*\.(upsert|insert|update|delete)\(/, path);
  }
  const form = readFileSync("src/features/reporting/workstyle/WorkstyleShareForm.tsx", "utf8");
  assert.match(form, /shareProductWorkstyle\(recipient\.userId, hidden\)/);
  assert.match(form, /shareProductWorkstyle\(recipient\.userId, \[\], true\)/);
  const page = readFileSync("src/app/me/profile/workstyle/page.tsx", "utf8");
  assert.match(page, /getWorkstyleShareState\(user\.id\)/);
  assert.match(page, /<WorkstyleShareForm/);
});
