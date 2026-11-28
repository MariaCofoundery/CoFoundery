import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isLocalSupabaseUrl } from "@/features/auth/devLogin";
import { PRODUCT_ITEMS } from "@/features/reporting/workstyle/model";
import { optionOnSide } from "@/features/reporting/workstyle/__tests__/v5Fixture";

/**
 * Ein Beispielteam fuer die Berichte - ausschliesslich lokal.
 *
 * Gewuenscht am 28.11.2026: Die Berichte (Ich, Team, Gesamtbild) lassen sich nur ansehen, wenn mehrere Personen
 * ein aktuelles Arbeitsprofil haben UND fuer das Team freigegeben haben. Dieses Skript legt das einmal an.
 *
 * Es setzt `npm run dev:seed` voraus (die drei Testkonten, ihre Faehigkeiten, Staerken und ihren Antrieb) und
 * geht denselben Weg wie die App: Anmelden als die Person, 29 Antworten ueber `save_workstyle_v5`, Teamfreigabe
 * ueber `set_team_share`. Nur das Team selbst wird mit dem Dienstschluessel angelegt, so wie es die Datenbank-Tests tun.
 *
 * Gleiche Sperre wie `dev-seed.ts`: laeuft nur gegen 127.0.0.1 / localhost. Darf beliebig oft laufen; ein schon
 * abgeschlossenes Profil bleibt wie es ist (abgeschlossene Antworten sind unveraenderlich).
 */

const PASSWORD = "cofoundery-local-only";
const PEOPLE = [
  { email: "dev@cofoundery.local", name: "Nora" },
  { email: "ben@cofoundery.local", name: "Ben" },
  { email: "carla@cofoundery.local", name: "Carla" },
] as const;
const TEAM_NAME = "Beispielteam Berichte";

type Side = "left" | "right";
/** Antwortmuster je Person: Seite je Bereich (rechts = oberes Ende), mit einzelnen Abweichungen je Frage. */
const PATTERNS: Record<string, { side: Record<string, Side>; scale: Record<string, number>; except?: Record<string, Side> }> = {
  Nora: {
    side: { EVI: "right", EL: "right", VOICE: "right", ORG: "left" },
    scale: { EXP: 4, AMB: 5 },
    // Nora: EXP gemischt, EL in einer Situation links.
    except: { "EL-04": "left" },
  },
  Ben: {
    side: { EVI: "left", EL: "right", VOICE: "left", ORG: "right" },
    scale: { EXP: 2, AMB: 1 },
    except: { "ORG-08": "left" },
  },
  Carla: {
    side: { EVI: "right", EL: "right", VOICE: "left", ORG: "right" },
    scale: { EXP: 3, AMB: 2 },
  },
};
const EXP_MIXED_NORA: Record<string, number> = { "EXP-01": 4, "EXP-02": 2, "EXP-03": 5, "EXP-04": 3, "EXP-06": 1 };

function requireLocalStack() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!url || !anonKey || !serviceKey) throw new Error("NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY und SUPABASE_SERVICE_ROLE_KEY fehlen (web/.env.local).");
  if (!isLocalSupabaseUrl(url)) throw new Error(`ABGEBROCHEN. Nur lokal erlaubt (127.0.0.1, localhost). NEXT_PUBLIC_SUPABASE_URL zeigt auf: ${url}`);
  return { url, anonKey, serviceKey };
}

async function signedIn(url: string, anonKey: string, email: string) {
  const client = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (error || !data.user) throw new Error(`Anmeldung als ${email} schlug fehl. Erst \`npm run dev:seed\` ausfuehren. (${error?.message ?? "kein Nutzer"})`);
  return { client, userId: data.user.id };
}

async function answerWorkstyle(client: SupabaseClient, admin: SupabaseClient, name: string) {
  const pattern = PATTERNS[name];
  const started = await client.rpc("start_workstyle_v5");
  if (started.error) throw new Error(`${name}: start_workstyle_v5: ${started.error.message}`);
  const assessmentId = (started.data as { assessment_id: string }).assessment_id;

  const { data: items, error } = await admin
    .from("workstyle_item_versions")
    .select("item_key,item_version,definition,position")
    .eq("instrument_id", "founder-workstyle-pretest-8-5a-v5")
    .order("position");
  if (error || !items?.length) throw new Error(`${name}: keine Fragen gefunden (${error?.message ?? "leer"}).`);

  let saved = 0;
  for (const row of items) {
    const item = PRODUCT_ITEMS.find((i) => i.item_key === row.item_key);
    if (!item) continue;
    const area = item.area_key ?? "";
    const definition = row.definition as { response_format: string; rendered_order?: unknown };
    const comparative = definition.response_format === "comparative";
    const side: Side = pattern.except?.[item.item_key] ?? pattern.side[area] ?? "left";
    const scale = name === "Nora" && EXP_MIXED_NORA[item.item_key] ? EXP_MIXED_NORA[item.item_key] : pattern.scale[area] ?? 3;
    const result = await client.rpc("save_workstyle_v5", {
      p_assessment_id: assessmentId,
      p_item_key: row.item_key,
      p_item_version: row.item_version,
      p_response_value: comparative ? null : scale,
      p_response_option: comparative ? optionOnSide(item, side) : null,
      p_missing_reason: null,
      p_rendered_order: definition.rendered_order ?? null,
    });
    if (result.error) {
      if (/workstyle_completed_answer_immutable/.test(result.error.message)) return "schon abgeschlossen, unveraendert gelassen";
      throw new Error(`${name} ${row.item_key}: ${result.error.message}`);
    }
    saved += 1;
  }
  return `${saved} Antworten gespeichert`;
}

async function main() {
  const { url, anonKey, serviceKey } = requireLocalStack();
  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

  const people = [] as { name: string; client: SupabaseClient; userId: string }[];
  for (const person of PEOPLE) people.push({ name: person.name, ...(await signedIn(url, anonKey, person.email)) });

  // Arbeitsprofile ueber den normalen Weg
  for (const person of people) console.log(`  ${person.name}: ${await answerWorkstyle(person.client, admin, person.name)}`);

  // Team (wie in den Datenbank-Tests): wiederverwenden, wenn es schon da ist
  const existing = await admin.from("founder_teams").select("id").eq("name", TEAM_NAME).limit(1).maybeSingle();
  let teamId = existing.data?.id as string | undefined;
  if (!teamId) {
    const created = await admin.from("founder_teams").insert({ name: TEAM_NAME, team_context: "pre_founder" }).select("id").single();
    if (created.error) throw new Error(`Team konnte nicht angelegt werden: ${created.error.message}`);
    teamId = created.data.id as string;
  }
  await admin.from("founder_team_members").upsert(people.map((p) => ({ team_id: teamId, user_id: p.userId })), { onConflict: "team_id,user_id", ignoreDuplicates: true });

  // Fähigkeiten für das Team sichtbar machen (nur die Bereiche, nicht die Tiefe)
  for (const person of people) await admin.from("person_core").update({ capability_disclosure: "areas" }).eq("user_id", person.userId);

  // Freigaben, jede Person fuer sich - ueber dieselben Funktionen wie die Knoepfe in der App
  for (const person of people) {
    for (const [rpc, args] of [
      ["set_team_share", { p_team_id: teamId, p_enabled: true }],
      ["set_team_strengths_share", { p_team_id: teamId, p_enabled: true }],
    ] as const) {
      const r = await person.client.rpc(rpc, args);
      if (r.error) console.log(`  (Hinweis) ${person.name}: ${rpc}: ${r.error.message}`);
    }
  }

  console.log(
    [
      "",
      "  Beispielteam steht - nur in der lokalen Datenbank.",
      "",
      `    Team:   ${TEAM_NAME}  (Nora, Ben, Carla)`,
      "    Muster: Nora und Ben stehen sich in Entscheidungen, Einwaenden, Unklarheit und Plaenen gegenueber,",
      "            Carla liegt je Bereich mal bei der einen, mal bei der anderen. Nora hat bei Erfahrung",
      "            und Ausprobieren gemischte Antworten (\"kommt auf die Situation an\").",
      "",
      "  Ansehen (als Nora: http://localhost:3000/dev-login, Passwort " + PASSWORD + "):",
      `    Teambericht  http://localhost:3000/teams/${teamId}/workstyle`,
      `    Gesamtbild   http://localhost:3000/teams/${teamId}/gesamtbild`,
      "    Ich-Bericht  http://localhost:3000/me/profile/workstyle",
      "",
    ].join("\n"),
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
