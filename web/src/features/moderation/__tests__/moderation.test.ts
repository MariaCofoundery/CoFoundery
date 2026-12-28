import assert from "node:assert/strict";
import * as nodeModule from "node:module";
import { beforeEach, test } from "node:test";

type ResolveResult = { url: string; shortCircuit?: boolean };
const registerHooks = (nodeModule as unknown as {
  registerHooks(hooks: { resolve(specifier: string, context: unknown, next: (specifier: string, context: unknown) => ResolveResult): ResolveResult }): { deregister(): void };
}).registerHooks;
const state = { signedIn: true, admin: true, guardError: false, writeError: false, calls: [] as Array<{ name: string; args: unknown }>, paths: [] as string[] };
const client = {
  rpc: async (name: string, args?: unknown) => {
    state.calls.push({ name, args });
    if (name === "is_platform_admin") return { data: state.admin, error: state.guardError ? {} : null };
    assert.equal(name, "moderate_network_report");
    return { error: state.writeError ? { message: "Never expose this secret" } : null };
  },
};
const testGlobal = globalThis as typeof globalThis & { __moderationTest?: { state: typeof state; client: typeof client } };
testGlobal.__moderationTest = { state, client };
const modules: Record<string, string> = {
  "@/lib/supabase/server": `export const createClient = async () => globalThis.__moderationTest.client;
    export const getRequestUser = async () => ({data: {user: globalThis.__moderationTest.state.signedIn ? {id:'session-user'} : null}});`,
  "next/navigation": `export function notFound() { throw new Error('NOT_FOUND'); } export function redirect(url) { throw new Error('REDIRECT:'+url); }`,
  "next/cache": `export function revalidatePath(path) { globalThis.__moderationTest.state.paths.push(path); }`,
};
const hooks = registerHooks({ resolve(specifier, context, next) {
  if (modules[specifier]) return { shortCircuit: true, url: `data:text/javascript,${encodeURIComponent(modules[specifier])}` };
  return next(specifier, context);
} });
const { requirePlatformAdmin } = await import("@/features/moderation/access");
hooks.deregister();
beforeEach(() => { Object.assign(state, { signedIn: true, admin: true, guardError: false, writeError: false, calls: [], paths: [] }); });
for (const denied of ["anonymous", "normal", "lookup-error"] as const) {
  test(`admin route guard denies ${denied} without data query`, async () => {
    state.signedIn = denied !== "anonymous";
    state.admin = denied !== "normal";
    state.guardError = denied === "lookup-error";
    await assert.rejects(requirePlatformAdmin(), /NOT_FOUND/);
    assert.deepEqual(state.calls.map((call) => call.name), denied === "anonymous" ? [] : ["is_platform_admin"]);
  });
}
test("explicit admin guard returns only session client", async () => { assert.equal(await requirePlatformAdmin(), client); });
