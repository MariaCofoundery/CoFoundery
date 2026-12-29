import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { COPY } from "@/features/frictionCheck/content";

// Fragekarten und Fortschritt ohne Zahlen (29.12.2026).
const code = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");

const CLIENT = "src/features/frictionCheck/FrictionCheck.tsx";
const PROGRESS = "src/features/frictionCheck/CheckProgress.tsx";
const CSS = "src/features/frictionCheck/friction.module.css";

test("progress shows three fixed sections, never a step count, percentage or remaining time", () => {
  const progress = code(PROGRESS);
  const client = code(CLIENT);
  assert.deepEqual([...COPY.nav.sections], ["Deine Lage", "Was zuletzt passiert ist", "Dein Schritt"]);
  assert.match(progress, /COPY\.nav\.sections\.map/);
  assert.match(progress, /COPY\.nav\.section\(current \+ 1, COPY\.nav\.sections\[current\]\)/, "screen readers hear the section, not a step");
  assert.match(client, /<CheckProgress state=\{state\} steps=\{steps\} step=\{step\} \/>/);
  for (const source of [progress, client]) {
    assert.doesNotMatch(source, /Schritt \$\{|von \$\{|steps\.length|%<|Minuten|progress=/);
  }
  assert.doesNotMatch(JSON.stringify(COPY.nav), /Schritt \d|\d+ ?%|Minute/);
  assert.equal("step" in COPY.nav, false, "the old 'Schritt x von y' helper is gone");
  assert.doesNotMatch(code(CSS), /\.stepCount|\.worldTag|\.progress\b/);
});

test("the progress stays decorative for assistive tech apart from one sentence", () => {
  const progress = code(PROGRESS);
  assert.match(progress, /<ol className=\{f\.journeyList\} aria-hidden="true">/);
  assert.match(progress, /className=\{f\.srOnly\}/);
});

test("question cards: world head with motif, skip/unknown as quiet options, keys 1-4 only on cards", () => {
  const client = code(CLIENT);
  assert.match(client, /data-world=\{cardWorld \?\? undefined\}/);
  assert.match(client, /<WorldMotif area=\{cardWorld\} \/>/);
  assert.match(client, /quiet=\{\[\{ id: SKIP_OPTION\.id, label: SKIP_OPTION\.label \}, \{ id: UNKNOWN_OPTION\.id, label: UNKNOWN_OPTION\.label \}\]\}/);
  assert.match(client, /\{cardWorld \? <span className=\{f\.keysHint\}>\{COPY\.nav\.keys\}<\/span> : null\}/);
  assert.equal(COPY.nav.keys, "Tasten 1–4");
});

test("number keys never fire inside text fields or with modifier keys", () => {
  const client = code(CLIENT);
  assert.match(client, /if \(!shortcuts\) return;/);
  assert.match(client, /event\.altKey \|\| event\.ctrlKey \|\| event\.metaKey/);
  assert.match(client, /el\.tagName === "TEXTAREA"/);
  assert.match(client, /window\.removeEventListener\("keydown", onKey\)/, "the listener is removed when the card changes");
});

test("the card echo sits in the nav dock, so it stays visible above Weiter on phones", () => {
  const client = code(CLIENT);
  const dock = client.indexOf("className={f.navDock}");
  const echo = client.indexOf('className={f.echo} role="status"');
  const row = client.indexOf("className={f.navRow}");
  assert.ok(dock > 0 && dock < echo && echo < row, "echo comes inside the dock, before the buttons");
  const css = code(CSS);
  assert.match(css, /\.navDock \{ position: sticky; bottom: 0;/);
  assert.match(css, /\.panel\.panel \{ overflow: clip; \}/, "overflow:hidden on the light section would break sticky");
});

test("touch devices hide key numbers and the key hint", () => {
  const css = code(CSS);
  assert.match(css, /@media \(hover: none\)[^{]*\{[^}]*\.key[^}]*display: none/);
  assert.match(css, /\.keysHint[^}]*display: none/);
});
