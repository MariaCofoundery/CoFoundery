import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const SUSPICIOUS_ENCODING_PATTERNS = [/Ã./u, /Â./u, /â€./u, /�/u, /\uFFFD/u];

test("source files contain no mojibake outside the normalization repair table", () => {
  const projectRoot = path.resolve(process.cwd(), "src");
  const docsRoot = path.resolve(process.cwd(), "docs");
  const files = [...collectTextFiles(projectRoot), ...collectTextFiles(docsRoot)];
  const excludedFiles = new Set([
    path.resolve(projectRoot, "features", "reporting", "__tests__", "encodingGuard.test.ts"),
  ]);

  for (const filePath of files) {
    if (excludedFiles.has(path.resolve(filePath))) {
      continue;
    }

    const content = fs.readFileSync(filePath, "utf8");
    for (const pattern of SUSPICIOUS_ENCODING_PATTERNS) {
      assert.equal(pattern.test(content), false, `Unexpected encoding pattern ${pattern} in ${filePath}`);
    }
  }
});

test("encoding guard still detects a real mojibake fixture", () => {
  const brokenFixture = `Ma${String.fromCodePoint(0xc3)}${String.fromCodePoint(0x0178)}`;
  assert.equal(SUSPICIOUS_ENCODING_PATTERNS.some((pattern) => pattern.test(brokenFixture)), true);
});

function collectTextFiles(root: string): string[] {
  if (!fs.existsSync(root)) return [];

  const entries = fs.readdirSync(root, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(root, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTextFiles(fullPath));
      continue;
    }

    if (!entry.isFile()) continue;
    if (!/\.(ts|tsx|json|md)$/u.test(entry.name)) continue;

    files.push(fullPath);
  }

  return files;
}
