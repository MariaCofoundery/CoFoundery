import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { ichPages, isOpenIn, parseOpenState, swapTeamPath, teamInView, vorhabenPages, wirPages } from "@/features/navigation/founder/alignNavTree";
import { chipsOf, searchTargets, trailOf, type FounderNavItem } from "@/features/navigation/founder/founderNav";

/**
 * Founder-Leiste, Variante A (17.12.2026, freigegeben von Maria): alles aufklappbar und gemerkt, Ich/Wir/Vorhaben mit ihren Seiten,
 * Teamauswahl bei mehreren Teams, "Programm" nur fuer Teams in einem Programm, "Profil bearbeiten" unter Ich.
 */
const source = (path: string) => readFileSync(path, "utf8");
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

test("das Team in Sicht: aus der Adresse, sonst das zuletzt benutzte - nie ein fremdes", () => {
  assert.equal(teamInView(`/teams/${B}/werte`, A, [A, B]), B);
  assert.equal(teamInView("/me/profile", A, [A, B]), A);
  assert.equal(teamInView(`/teams/${"3".repeat(8)}-3333-4333-8333-333333333333`, A, [A, B]), A, "fremdes Team in der Adresse zaehlt nicht");
  assert.equal(teamInView("/align", null, [B]), B);
  assert.equal(teamInView("/align", null, []), null);
  assert.equal(swapTeamPath(`/teams/${A}/werte`, B), `/teams/${B}/werte`);
  assert.equal(swapTeamPath(`/teams/${A}/setup/equity`, B), `/teams/${B}/setup`);
  assert.equal(swapTeamPath("/me/profile", B), `/teams/${B}`);
});

test("Ich, Wir, Vorhaben: alle Seiten, genau eine aktiv; Programm nur im Programm; Profil bearbeiten unter Ich", () => {
  assert.deepEqual(ichPages().map((page) => page.key), ["me", "workstyle", "capability", "strengths", "values", "emotional", "longReport", "edit"]);
  const active = (pages: { key: string; isActive: (p: string) => boolean }[], path: string) => pages.filter((page) => page.isActive(path)).map((page) => page.key);
  assert.deepEqual(active(ichPages(), "/me/profile/werte"), ["values"]);
  assert.deepEqual(active(ichPages(), "/profile"), ["edit"]);
  assert.deepEqual(active(ichPages(), "/profile/direction"), ["strengths"]);
  assert.deepEqual(wirPages(A, false).map((page) => page.key), ["overview", "workstyle", "roles", "values", "strengths", "library"]);
  assert.ok(wirPages(A, true).some((page) => page.key === "program"));
  assert.deepEqual(active(wirPages(A, true), `/teams/${A}`), ["overview"]);
  assert.deepEqual(active(wirPages(A, true), `/teams/${A}/werte`), ["values"]);
  assert.deepEqual(active(vorhabenPages(A), `/teams/${A}/setup/equity`), ["setup"]);
  assert.deepEqual(active(vorhabenPages(A), "/founder-alignment/vorhaben/vergleich"), ["venture"]);
});

test("gemerkter Zustand: nur sinnvolle Eintraege, ohne Wahl offen was aktiv ist", () => {
  assert.deepEqual(parseOpenState('{"align":true,"find":false,"x":"ja"}'), { align: true, find: false });
  assert.deepEqual(parseOpenState("kaputt"), {});
  assert.deepEqual(parseOpenState("[1]"), {});
  assert.equal(isOpenIn({}, "find", true), true);
  assert.equal(isOpenIn({ find: false }, "find", true), false);
  assert.equal(isOpenIn({ connect: true }, "connect", false), true);
});

test("Ort, Suche und Handy-Chips kennen die dritte Ebene", () => {
  const items: FounderNavItem[] = [
    {
      key: "align",
      href: "/align",
      label: "Align",
      active: true,
      children: [
        { href: "/align", label: "Übersicht", active: false },
        { key: "wir", href: "/teams/a", label: "Wir", active: true, children: [{ href: "/teams/a", label: "Übersicht", active: false }, { href: "/teams/a/werte", label: "Werte", active: true }] },
      ],
    },
  ];
  assert.deepEqual(trailOf(items), ["Align", "Wir", "Werte"]);
  assert.deepEqual(chipsOf(items[0]).map((chip) => chip.label), ["Übersicht", "Werte"]);
  assert.ok(searchTargets(items).some((entry) => entry.href === "/teams/a/werte" && entry.parent === "Align › Wir"));
});

test("Einbau: Leiste mit Suche oben, Alles auf/zu, Teamauswahl, Mehr zeigt den Baum; Daten aus dem Layout", () => {
  const chrome = source("src/features/navigation/founder/FounderChrome.tsx");
  assert.match(chrome, /data-rail-search/);
  assert.match(chrome, /data-nav-fold-all/);
  assert.match(chrome, /router\.push\(swapTeamPath\(pathname, event\.target\.value\)\)/);
  assert.match(chrome, /data-more-tree/);
  assert.match(chrome, /window\.localStorage\.setItem\(NAV_OPEN_STORAGE_KEY/);
  const shell = source("src/features/navigation/ProductShell.tsx");
  assert.match(shell, /wirPages\(navTeamId, programTeamIds\.includes\(navTeamId\)\)/);
  assert.match(shell, /founderTeams\.length > 1/);
  const layout = source("src/app/layout.tsx");
  assert.match(layout, /founderTeams=\{founderTeams\}/);
  assert.match(layout, /programTeamIds=\{programTeamIds\}/);
  for (const locale of ["de", "en"]) {
    const nav = JSON.parse(source(`messages/${locale}/navigation.json`));
    assert.ok(nav.alignPages.ich.edit && nav.alignPages.wir.program && nav.alignPages.vorhaben.setup, locale);
    assert.ok(nav.founder.openAll && nav.founder.closeAll && nav.founder.team, locale);
  }
});
