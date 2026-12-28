import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

test("historical workbook URLs are gone and redirect", () => {
  // Seit 28.12.2026 sind die Workbook-Seiten (inkl. intro) entfernt; gemerkte Adressen leiten weiter.
  assert.ok(!existsSync("src/app/(product)/founder-alignment/workbook"));
  assert.ok(
    readFileSync("next.config.mjs", "utf8").includes('{ source: "/founder-alignment/workbook/:path*", destination: "/align", permanent: false }'),
  );
});
