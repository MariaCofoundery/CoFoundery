import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { trailOf, type FounderNavItem } from "@/features/navigation/founder/founderNav";

const read = (...parts: string[]) => readFileSync(join(...parts), "utf8");

/**
 * GEMELDET AM 30.09.2026: „Ich weiß nicht, wo ich bin.“
 *
 * Bis 18.12.2026 beantwortete das eine Krumenzeile in der hellen Kopfleiste. Die Kopfleiste ist entfallen; die
 * Ortsangabe steht jetzt oben in der Founder-Leiste ("Connect › Menschen") und als hervorgehobener Eintrag in beiden
 * Seitenleisten. Geprueft werden dieselben zwei Eigenschaften, an denen sie scheitern koennte.
 */

test("die Ortsangabe kommt aus dem Navigationsbaum, nicht aus dem Pfad", () => {
  // Aus dem Pfad gebaut stuende dort „Teams › 3f2a-91c8-… › Setup“ - eine Kennung, die niemandem etwas sagt.
  const items: FounderNavItem[] = [
    { key: "home", href: "/dashboard", label: "Start", active: false, children: [] },
    {
      key: "connect",
      href: "/connect",
      label: "Connect",
      active: true,
      children: [
        { key: "people", href: "/connect/people", label: "Menschen", active: true },
        { key: "problems", href: "/connect/problems", label: "Probleme", active: false },
      ],
    },
  ] as FounderNavItem[];
  assert.deepEqual(trailOf(items), ["Connect", "Menschen"]);
  const nav = read("src", "features", "navigation", "founder", "founderNav.ts");
  const fn = nav.slice(nav.indexOf("export function trailOf"), nav.indexOf("}\n", nav.indexOf("export function trailOf")));
  assert.ok(!/split\(/.test(fn), "die Ortsangabe zerlegt den Pfad");
  assert.match(read("src", "features", "navigation", "founder", "FounderChrome.tsx"), /const trail = useMemo\(\(\) => trailOf\(items\), \[items\]\)/);
});

test("„hier“ steht nur da, wo man wirklich ist - nach Adresse, nicht nach Position", () => {
  // Aktiv ist ein Eintrag, wenn seine Regel auf die Adresse passt (isActive(pathname)); daraus kommt aria-current.
  const shell = read("src", "features", "navigation", "ProductShell.tsx");
  assert.match(shell, /active: item\.isActive\(pathname\)/);
  assert.match(shell, /active: subItem\.isActive\(pathname\)/);
  for (const chrome of [
    read("src", "features", "navigation", "founder", "FounderChrome.tsx"),
    read("src", "features", "navigation", "workspace", "WorkspaceChrome.tsx"),
  ]) {
    assert.match(chrome, /aria-current=\{[^}]*"page"/);
  }
});
