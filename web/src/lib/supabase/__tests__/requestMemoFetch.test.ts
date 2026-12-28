import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { createMemoizingFetch, isMemoizableRead, NOT_READ_ONLY_RPCS, type MemoStore } from "@/lib/supabase/requestMemoFetch";

/**
 * Zwischenspeicher fuer identische Lese-Anfragen im selben Seitenaufbau (07.12.2026): spart doppelte Wege zu Supabase, ohne je einen alten Stand
 * zu zeigen. Alles hier laeuft ohne Netz und ohne Next: `inner` ist eine Attrappe, die ihre Aufrufe zaehlt.
 */
const BASE = "http://db.test";
function setup(options: { render?: boolean; store?: MemoStore | null } = {}) {
  const calls: string[] = [];
  let counter = 0;
  const inner: typeof fetch = async (input, init) => {
    const method = (init?.method ?? "GET").toUpperCase();
    calls.push(`${method} ${String(input).replace(BASE, "")}`);
    counter += 1;
    return new Response(JSON.stringify({ n: counter }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const store: MemoStore | null = options.store === undefined ? new Map() : options.store;
  const memo = createMemoizingFetch({ inner, getStore: () => store, isPageRender: async () => options.render ?? true });
  const get = (path: string, headers: Record<string, string> = { authorization: "Bearer a" }) => memo(`${BASE}${path}`, { method: "GET", headers });
  const rpc = (name: string, body: unknown = {}, headers: Record<string, string> = { authorization: "Bearer a" }) =>
    memo(`${BASE}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify(body) });
  return { calls, store, memo, get, rpc };
}

test("dieselbe Lese-Anfrage geht im selben Seitenaufbau nur einmal raus - auch gleichzeitig, und jede bekommt eine lesbare Kopie", async () => {
  const { calls, get, rpc } = setup();
  const [a, b, c] = await Promise.all([get("/rest/v1/profiles?select=*"), get("/rest/v1/profiles?select=*"), get("/rest/v1/profiles?select=*")]);
  assert.deepEqual(await Promise.all([a.json(), b.json(), c.json()]), [{ n: 1 }, { n: 1 }, { n: 1 }]);
  const x = await rpc("get_founder_team_member_presentations", { p_team_id: "t1" });
  const y = await rpc("get_founder_team_member_presentations", { p_team_id: "t1" });
  assert.deepEqual([await x.json(), await y.json()], [{ n: 2 }, { n: 2 }]);
  assert.deepEqual(calls, ["GET /rest/v1/profiles?select=*", "POST /rest/v1/rpc/get_founder_team_member_presentations"]);
});

test("andere Adresse, anderer Inhalt oder andere Anmeldung: eigene Anfrage - nie die Antwort einer anderen Person", async () => {
  const { calls, get, rpc } = setup();
  await get("/rest/v1/profiles?select=a");
  await get("/rest/v1/profiles?select=b");
  await get("/rest/v1/profiles?select=a", { authorization: "Bearer andere-person" });
  await rpc("get_team_capability", { p_team_id: "t1" });
  await rpc("get_team_capability", { p_team_id: "t2" });
  await rpc("get_team_capability", { p_team_id: "t1" }, { authorization: "Bearer andere-person" });
  assert.equal(calls.length, 6);
});

test("Schreiben leert den Speicher vorher und nachher: gelesen, geschrieben, wieder gelesen = neuer Stand", async () => {
  const { calls, get, rpc, memo } = setup();
  assert.deepEqual(await (await get("/rest/v1/person_values")).json(), { n: 1 });
  await memo(`${BASE}/rest/v1/person_values`, { method: "POST", headers: { authorization: "Bearer a" }, body: "{}" });
  assert.deepEqual(await (await get("/rest/v1/person_values")).json(), { n: 3 }, "nach dem Schreiben frisch gelesen");
  await rpc("save_person_values", { p_items: [] });
  await rpc("set_value_team_share", {});
  assert.deepEqual(await (await get("/rest/v1/person_values")).json(), { n: 6 });
  assert.equal(calls.filter((c) => c.startsWith("GET")).length, 3);
});

test("Anmelden und Abmelden zaehlen als Schreiben: danach keine Antwort von vorher", async () => {
  const { get, memo } = setup();
  assert.deepEqual(await (await get("/auth/v1/user")).json(), { n: 1 });
  await memo(`${BASE}/auth/v1/token?grant_type=password`, { method: "POST", body: "{}" });
  assert.deepEqual(await (await get("/auth/v1/user")).json(), { n: 3 });
  await memo(`${BASE}/auth/v1/logout`, { method: "POST" });
  assert.deepEqual(await (await get("/auth/v1/user")).json(), { n: 5 });
});

test("Funktionen ohne lesenden Namen und die nicht als Lese-Funktion deklarierten werden nie gespeichert", async () => {
  const { calls, rpc } = setup();
  for (const name of ["create_in_app_notice", "save_person_values", "consent_team_program", "get_collaboration_prompt_reveal", "get_pending_announcement"]) {
    await rpc(name, {});
    await rpc(name, {});
  }
  assert.equal(calls.length, 10, "jede Schreib- und Unklar-Funktion geht jedes Mal raus");
  assert.ok(isMemoizableRead("POST", new URL(`${BASE}/rest/v1/rpc/get_team_values`)));
  assert.ok(!isMemoizableRead("POST", new URL(`${BASE}/rest/v1/rpc/get_pending_announcement`)));
  assert.ok(!isMemoizableRead("POST", new URL(`${BASE}/rest/v1/rpc/create_thing`)));
  assert.ok(!isMemoizableRead("POST", new URL(`${BASE}/rest/v1/some_table`)));
  assert.ok(!isMemoizableRead("DELETE", new URL(`${BASE}/rest/v1/some_table`)));
  assert.ok(isMemoizableRead("HEAD", new URL(`${BASE}/rest/v1/some_table`)));
});

test("ausserhalb eines Seitenaufbaus (Aktion, Schnittstelle, kein Speicher) geht alles direkt durch", async () => {
  for (const options of [{ render: false }, { store: null }]) {
    const { calls, get } = setup(options);
    await get("/rest/v1/profiles");
    await get("/rest/v1/profiles");
    assert.equal(calls.length, 2, JSON.stringify(options));
  }
});

test("Abbruchsignal und nicht-textlicher Inhalt gehen direkt durch; eine gescheiterte Anfrage bleibt nicht haengen", async () => {
  const { calls, memo } = setup();
  const controller = new AbortController();
  await memo(`${BASE}/rest/v1/profiles`, { signal: controller.signal });
  await memo(`${BASE}/rest/v1/profiles`, { signal: controller.signal });
  await memo(`${BASE}/rest/v1/upload`, { method: "POST", body: new Uint8Array([1]) });
  assert.equal(calls.length, 3);
  let attempts = 0;
  const shared: MemoStore = new Map();
  const flaky = createMemoizingFetch({
    inner: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("Netz weg");
      return new Response("{}");
    },
    getStore: () => shared,
    isPageRender: async () => true,
  });
  await assert.rejects(flaky(`${BASE}/rest/v1/x`, { method: "GET" }));
  await flaky(`${BASE}/rest/v1/x`, { method: "GET" });
  assert.equal(attempts, 2, "der Fehler wurde nicht gespeichert");
});

test("Einbau: nur der Server-Client benutzt ihn, der Speicher gehoert zu einer Anfrage, Aktionen sind ausgenommen", () => {
  const server = readFileSync("src/lib/supabase/server.ts", "utf8");
  assert.match(server, /global: \{ fetch: memoizedFetch \}/);
  assert.match(server, /const requestStore = cache\(\(\): MemoStore => new Map\(\)\);/);
  assert.match(server, /incoming\.get\("next-action"\)\) return false;/);
  for (const file of ["src/lib/supabase/client.ts", "src/lib/supabase/middleware.ts"]) assert.doesNotMatch(readFileSync(file, "utf8"), /memoizedFetch|requestMemoFetch/, file);
  // Die Liste der nicht als Lese-Funktion deklarierten Funktionen ist nicht leer und enthaelt nur lesende Namen.
  assert.ok(NOT_READ_ONLY_RPCS.size >= 10);
  // Die Lesefunktionen der frueheren Workstyle-Fassungen und des Forschungsteils ruft die App seit 28.12.2026 nicht mehr auf.
  for (const gone of ["get_my_workstyle_pretest", "get_workstyle_research_dataset", "get_workstyle_research_dataset_version", "get_workstyle_team_inputs"]) assert.ok(!NOT_READ_ONLY_RPCS.has(gone), gone);
  for (const name of NOT_READ_ONLY_RPCS) assert.match(`/rest/v1/rpc/${name}`, /^\/rest\/v1\/rpc\/(get|count|is|has|can|list|load|read)_/);
});
