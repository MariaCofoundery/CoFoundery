import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isProductChromePath } from "@/features/navigation/productChromePath";
import { button, chip, notice } from "@/features/ui/design";

const read = (path: string) => readFileSync(path, "utf8");

// Stilregeln v2 (Designbefund 18.12.2026): eine Schrift, feste Grundwerte, Lila handelt, Nachtblau traegt,
// kein Stapel aus gesperrtem Label, Titel und Einleitung.

test("Grundwerte stehen einmal in globals.css: Farben mit Rollen, sieben Textgroessen, drei Ecken", () => {
  const css = read("src/app/globals.css");
  for (const token of ["--color-night:", "--color-action:", "--color-glow:", "--color-glow-ink:", "--color-page:", "--radius-control:", "--radius-card:", "--radius-panel:"]) {
    assert.ok(css.includes(token), token);
  }
  const sizes = ["display", "title", "heading", "lead", "body", "small", "micro"].map((name) => css.includes(`--text-${name}:`));
  assert.ok(sizes.every(Boolean), "sieben Textgroessen");
  assert.match(css, /--text-micro: 0\.75rem/, "nichts unter 12px");
  // Der Haupt-Knopf ist ein gedecktes Lila; der Logo-Verlauf gehoert den besonderen Momenten.
  const cta = css.slice(css.indexOf(".brand-cta {"), css.indexOf("}", css.indexOf(".brand-cta {")));
  assert.match(cta, /background-color: var\(--color-action\)/);
  assert.doesNotMatch(cta, /gradient/);
  assert.match(css, /\.brand-moment \{[^}]*linear-gradient\(90deg, var\(--color-action\), var\(--color-glow\)\)/);
  assert.match(css, /body \{[^}]*background: var\(--color-page\)/, "ruhiger Grund statt Pastellverlauf");
});

test("Bausteine: ein Haupt-Knopf ohne Verlauf, nichts unter 12px, kein Label-Baustein", () => {
  assert.match(button("primary"), /bg-action text-white/);
  assert.doesNotMatch(button("primary"), /gradient/);
  assert.match(button("secondary", "sm"), /min-h-9/);
  assert.match(button(), /min-h-11/, "44px Tippflaeche");
  assert.match(chip("ok"), /text-micro/);
  assert.match(notice("alert"), /rounded-card/);
  const design = read("src/features/ui/design.ts");
  assert.doesNotMatch(design, /uppercase|tracking-\[/);
  assert.doesNotMatch(design, /text-\[\d/, "keine eigenen Pixelgroessen");
  const header = read("src/features/ui/PageHeader.tsx");
  assert.doesNotMatch(header, /eyebrow|kicker|uppercase/);
});

test("Eingangsseiten stehen im Markenrahmen - ohne gesperrtes Label und ohne Lila-Blau-Verlauf", () => {
  const frame = read("src/features/ui/EntryFrame.tsx");
  assert.match(frame, /brand-panel/);
  assert.match(frame, /<BrandLogo tone="onDark"/);
  for (const file of [
    "src/app/(product)/login/page.tsx",
    "src/app/(product)/start/page.tsx",
    "src/app/(product)/invite/link/[token]/page.tsx",
    "src/app/join/page.tsx",
    "src/app/join/welcome/page.tsx",
  ]) {
    const page = read(file);
    assert.match(page, /<EntryFrame/, file);
    assert.doesNotMatch(page, /uppercase|tracking-\[0\.1|eyebrow/, file);
    assert.doesNotMatch(page, /linear-gradient\(120deg/, file);
  }
  // Eingangsseiten tragen keine Kopfleiste: der Rahmen ist ihr Erscheinungsbild.
  assert.equal(isProductChromePath("/login"), false);
  assert.equal(isProductChromePath("/start"), false);
  const join = read("src/app/join/JoinClient.tsx");
  assert.doesNotMatch(join, /uppercase|eyebrow|linear-gradient\(120deg/);
  // Die Entscheidung beim Beitritt bleibt ausdruecklich: nichts geschieht vor dem Klick.
  assert.match(join, /acceptWithChoice\(uiState\.token, uiState\.invitationId, true\)/);
});

test("Eingangstexte: Rahmen-Saetze in beiden Sprachen, die alten Labels sind weg", () => {
  for (const locale of ["de", "en"]) {
    const auth = JSON.parse(read(`messages/${locale}/auth.json`));
    assert.ok(auth.entry.claim && auth.entry.text && auth.entry.footer, locale);
    assert.equal(auth.login.eyebrow, undefined);
    assert.equal(auth.start.eyebrow, undefined);
    const invite = JSON.parse(read(`messages/${locale}/invite.json`));
    assert.equal(invite.link.eyebrow, undefined);
    assert.equal(invite.join.choice.eyebrow, undefined);
  }
});
