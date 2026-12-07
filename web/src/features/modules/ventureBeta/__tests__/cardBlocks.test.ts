import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { betaCardBlocks } from "@/features/modules/ventureBeta/cardBlocks";

/**
 * Die Karte "So willst du gründen" liest die Beta (die einzige Fassung seit 12.11.2026): was dort eingetragen ist, steht auf der Karte.
 */
const bundle = JSON.parse(readFileSync("messages/de/ventureBeta.json", "utf8"));
const translate = (key: string, values?: Record<string, string>) => {
  const text = key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], bundle) as string | undefined;
  return (text ?? key).replace("{answer}", values?.answer ?? "");
};

test("eingetragene Antworten stehen als Zeilen je Block, in der Reihenfolge der Beta", () => {
  const blocks = betaCardBlocks(
    [
      { block_id: "C07", value: { optionId: "C07_o4" }, missing_code: null },
      { block_id: "Z01", value: { optionId: "Z01_o1" }, missing_code: null },
    ],
    translate,
    "de",
  );
  assert.deepEqual(blocks.map((block) => block.key), ["vision", "situation"]);
  assert.equal(blocks[1]!.lines[0]!, "Du planst ein: 21–30 Stunden pro Woche");
  assert.match(blocks[0]!.lines[0]!, /Bewusst klein bleiben/);
});

test("ohne Antworten gibt es keine Blöcke, und private Beträge stehen nie auf der Karte", () => {
  assert.deepEqual(betaCardBlocks([], translate, "de"), []);
  const blocks = betaCardBlocks([{ block_id: "M01p", value: { amount: 9999, currency: "EUR" }, missing_code: null }], translate, "de");
  assert.deepEqual(blocks, []);
});

test("die Profilseite nimmt die Beta zuerst, fällt nur ohne Beta auf frühere Antworten zurück und zeigt die Einladung dann nicht doppelt", () => {
  const page = readFileSync("src/app/me/profile/page.tsx", "utf8");
  assert.match(page, /loadBetaPageState\(supabase, user\.id, aktuellesVorhaben\.id\)/);
  assert.match(page, /betaState\?\.submitted\?\.answers \?\? betaState\?\.draft\?\.answers/);
  // Seit der Durchsicht 30.11.2026 gibt es keine eigene Einladungskarte mehr - nur noch einen Einstieg.
  assert.doesNotMatch(page, /BetaProfileCard/);
  const cards = readFileSync("src/features/profile/ProfileCards.tsx", "utf8");
  assert.match(cards, /props\.ventureBeta && props\.ventureBeta\.blocks\.length > 0/);
});

test("Zahlen werden Kacheln, Wahlantworten kurze Sätze (bei langen Beschriftungen bis zum Doppelpunkt) - und private Beträge fehlen", async () => {
  const { betaCardFacts } = await import("@/features/modules/ventureBeta/cardBlocks");
  const facts = betaCardFacts(
    [
      { block_id: "C07", value: { optionId: "C07_o4" }, missing_code: null },
      { block_id: "M03", value: { number: 6, unit: "Monate" }, missing_code: null },
      { block_id: "Z01", value: { optionId: "Z01_o1" }, missing_code: null },
      { block_id: "M02p", value: { amount: 15000, currency: "EUR" }, missing_code: null },
    ],
    "de",
  );
  assert.deepEqual(facts.figures.map((f) => [f.id, f.value]), [["C07", "21–30"], ["M03", "6"]]);
  assert.equal(facts.chips[0]?.id, "Z01");
  assert.equal(facts.chips[0]?.text, "Bewusst klein bleiben");
  assert.equal(facts.chips[0]?.count, 1);
  assert.ok(!JSON.stringify(facts).includes("15000"));
});

test("bei zwei gewählten Rollen zählt der Chip zwei (Mehrzahl 'Rollen'), bei einer eins", async () => {
  const { betaCardFacts } = await import("@/features/modules/ventureBeta/cardBlocks");
  const two = betaCardFacts([{ block_id: "O01", value: { optionIds: ["O01_o2", "O01_o3"] }, missing_code: null }], "de");
  assert.equal(two.chips[0]?.count, 2);
  const one = betaCardFacts([{ block_id: "O01", value: { optionIds: ["O01_o2"] }, missing_code: null }], "de");
  assert.equal(one.chips[0]?.count, 1);
  for (const locale of ["de", "en"]) {
    const label = JSON.parse(readFileSync(`messages/${locale}/profile.json`, "utf8")).cards.venture.betaChips.O01 as string;
    assert.match(label, /plural, one \{/);
  }
});
