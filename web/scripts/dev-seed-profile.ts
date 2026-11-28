import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isLocalSupabaseUrl } from "@/features/auth/devLogin";
import { readableItems } from "@/features/instruments/align/questionnaireData";

/**
 * Das Testprofil von Nora Testerin komplett ausfuellen - ausschliesslich lokal.
 *
 * Gewuenscht am 28.11.2026: Die Profilseite (/me/profile) soll einmal ganz gefuellt aussehen, nicht nur dort, wo
 * `dev:seed` schon etwas angelegt hat. Dieses Skript ergaenzt, was dort fehlt:
 *
 *   - Werte (5, mit eigenen Worten) und die Werte-Freigabe fuer das Beispielteam
 *   - Ich-Kurzprofil (Satz, Staerken aus den vorhandenen, "ich suche", "ich biete") - NICHT im Netzwerk geteilt
 *   - Netzwerk, Zugaenge und Angebote (bestaetigte Eintraege)
 *   - "So willst du gruenden": alle Antworten zum Vorhaben "Beispielteam Berichte", abgegeben und bestaetigt
 *
 * Voraussetzung: `npm run dev:seed` und `npm run dev:seed:reports` (Konten, Fähigkeiten, Staerken, Antrieb, Team).
 * Gleiche Sperre wie die anderen Seeds: laeuft nur gegen 127.0.0.1 / localhost. Darf beliebig oft laufen.
 *
 * Es werden nur Zeilen von Nora angefasst. Alles, was die App selbst ueber ihre Schreibwege prueft, wird hier mit dem
 * Dienstschluessel gesetzt; die Formate der Vorhaben-Antworten stammen aus dem Fragebogen selbst (`readableItems`).
 */

const EMAIL = "dev@cofoundery.local";
const PASSWORD = "cofoundery-local-only";
const TEAM_NAME = "Beispielteam Berichte";

function requireLocalStack() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  if (!url || !anonKey || !serviceKey) throw new Error("NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY und SUPABASE_SERVICE_ROLE_KEY fehlen (web/.env.local).");
  if (!isLocalSupabaseUrl(url)) throw new Error(`ABGEBROCHEN. Nur lokal erlaubt (127.0.0.1, localhost). NEXT_PUBLIC_SUPABASE_URL zeigt auf: ${url}`);
  return { url, anonKey, serviceKey };
}

function check(error: { message: string } | null, what: string) {
  if (error) throw new Error(`${what}: ${error.message}`);
}

async function seedValues(admin: SupabaseClient, userId: string, teamId: string) {
  await admin.from("person_values").delete().eq("user_id", userId);
  const rows = [
    { slot: 1, value_key: "ehrlichkeit", meaning: "Auch unbequeme Dinge früh sagen, bevor sie größer werden." },
    { slot: 2, value_key: "verantwortung", meaning: "Was ich zusage, halte ich. Und wenn nicht, sage ich es rechtzeitig." },
    { slot: 3, value_key: "lernen", meaning: "Fehler zeigen, daraus etwas machen und nicht nach Schuld suchen." },
    { slot: 4, value_key: "zusammenhalt", meaning: "Ein Team, das auch im Streit zusammenbleibt." },
    { slot: 5, value_key: "custom", label: "Die Betroffenen am Tisch", meaning: "Wer ein Problem hat, sitzt mit uns am Tisch, wenn wir es lösen." },
  ].map((row) => ({ user_id: userId, label: null as string | null, ...row }));
  check((await admin.from("person_values").insert(rows)).error, "Werte");
  check(
    (await admin.from("person_value_settings").upsert({ user_id: userId, violated_note: "Wenn Dinge schöngeredet werden, werde ich still und ziehe mich zurück.", connect_show: false }, { onConflict: "user_id" })).error,
    "Werte-Einstellungen",
  );
  // Werte mit dem Beispielteam geteilt (eigene Freigabe, wie sie die Person im Beitrittsdialog gibt).
  check((await admin.from("person_value_team_shares").upsert({ user_id: userId, team_id: teamId }, { onConflict: "user_id,team_id" })).error, "Werte-Freigabe");
}

async function seedShortProfile(admin: SupabaseClient, userId: string) {
  const { data: strengths } = await admin.from("person_strengths").select("label, statement, theme").eq("user_id", userId).order("created_at").limit(3);
  const list = (strengths ?? []).map((row, index) => ({
    theme: (row as { theme: string | null }).theme ?? null,
    label: String((row as { label: string | null; statement: string }).label ?? (row as { statement: string }).statement).slice(0, 60),
    quote: index === 0 ? "Ich frage lieber zweimal nach, als eine falsche Lösung zu bauen." : null,
  }));
  check(
    (
      await admin.from("person_short_profiles").upsert(
        {
          user_id: userId,
          tagline: "Baut Werkzeuge, die Pflegeteams wirklich entlasten",
          strengths: list,
          seeks: "Eine technische Mitgründerin oder einen technischen Mitgründer mit Klinik-IT-Erfahrung",
          offers: "Produktentdeckung und Nutzerforschung im Gesundheitsbereich",
          // Eigene Zustimmung, bewusst aus: Die Karte ist angelegt, aber im Netzwerk noch nicht sichtbar.
          shared_in_network: false,
        },
        { onConflict: "user_id" },
      )
    ).error,
    "Kurzprofil",
  );
}

async function seedResources(admin: SupabaseClient, userId: string) {
  await admin.from("person_resources").delete().eq("user_id", userId).eq("origin", "self");
  const rows = [
    { kind: "network", label: "Zugang zu zwei Pflegeheim-Verbünden in Sachsen" },
    { kind: "access", label: "Pilotstation an einem Leipziger Klinikum" },
    { kind: "offer", label: "Interviewleitfäden für Pflegeteams, sofort nutzbar" },
  ].map((row) => ({ user_id: userId, origin: "self", status: "confirmed", decided_at: new Date().toISOString(), ...row }));
  check((await admin.from("person_resources").insert(rows)).error, "Ressourcen");
}

type ItemLike = { itemId: string; answerFormat: string; options: { optionId: string }[]; ratingOptions?: unknown[] };

/** Eine passende, lesbare Antwort je Format. Kurze, glaubwuerdige Werte; nichts, was die Anzeige nicht lesen kann. */
function answerFor(item: ItemLike): Record<string, unknown> | null {
  const pick = (fraction: number) => item.options[Math.min(item.options.length - 1, Math.floor(item.options.length * fraction))]?.optionId;
  switch (item.answerFormat) {
    case "ordinal_choice":
    case "single_choice": {
      // R04 ("Lebensunterhalt aus dem Vorhaben") hat eine Option "ab Datum", die ein Datum braucht: hier die erste Option.
      const optionId = item.itemId === "R04" ? item.options[0]?.optionId : pick(0.6);
      return optionId ? { optionId } : null;
    }
    case "multi_choice":
    case "multi_choice_priority": {
      const ids = item.options.slice(0, 2).map((option) => option.optionId);
      if (ids.length === 0) return null;
      return item.answerFormat === "multi_choice_priority" ? { optionIds: ids, priorityOptionId: ids[0] } : { optionIds: ids };
    }
    case "structured_text":
      return { text: "In drei Jahren arbeiten dreißig Pflegeeinrichtungen mit uns, und wir finanzieren uns aus den Lizenzen." };
    case "money_range":
      return { amount: item.itemId === "B01" ? 15000 : 2500, currency: "EUR" };
    case "number_range": {
      const spec: Record<string, { number: number; unit: string }> = {
        R01: { number: 25, unit: "Stunden pro Woche" },
        R02: { number: 12, unit: "Monate" },
        B04: { number: 6, unit: "Monate" },
      };
      return spec[item.itemId] ?? { number: 6, unit: "Monate" };
    }
    case "value_case":
      return { importanceA: Math.max(1, Math.ceil((item.ratingOptions?.length ?? 5) * 0.8)), importanceB: Math.max(1, Math.ceil((item.ratingOptions?.length ?? 5) * 0.6)), path: "A" };
    case "free_text_repeatable":
      return {
        entries: [
          { entryId: "e1", text: "Keine Nachtarbeit im ersten Jahr" },
          { entryId: "e2", text: "Keine Patientendaten verkaufen, auch nicht anonymisiert" },
        ],
      };
    case "free_text_per_entry":
      return { perEntry: { e1: "Ich brauche Schlaf, um verlässlich zu bleiben.", e2: "Das ist der Grund, warum ich das hier überhaupt mache." } };
    default:
      // Zeitfenster und Personenlisten: zu viel fuer die Karten, deshalb hier nicht erfunden.
      return null;
  }
}

async function seedVenture(admin: SupabaseClient, userId: string, teamId: string) {
  // Abgegebene Antworten sind in der Datenbank eingefroren (`alignment_answer_frozen_after_submit`). Fuer einen
  // wiederholbaren Lauf wird das Vorhaben deshalb neu angelegt, nicht ueberschrieben.
  const old = await admin.from("assessments").select("id").eq("user_id", userId).eq("instrument_id", "venture-alignment-v1").eq("venture_id", teamId);
  for (const row of old.data ?? []) {
    check((await admin.from("assessments").delete().eq("id", row.id)).error, "Altes Vorhaben entfernen");
  }
  const now = new Date().toISOString();
  const created = await admin
    .from("assessments")
    .insert({ user_id: userId, module: "venture_alignment", instrument_id: "venture-alignment-v1", venture_id: teamId })
    .select("id")
    .single();
  check(created.error, "Vorhaben anlegen");
  const assessmentId = created.data!.id as string;

  const rows = readableItems("venture_alignment").flatMap((item) => {
    const value = answerFor(item as unknown as ItemLike);
    return value ? [{ assessment_id: assessmentId, block_id: item.itemId, answer_format: item.answerFormat, value, answered_at: now }] : [];
  });
  check((await admin.from("alignment_answers").insert(rows)).error, "Vorhaben-Antworten");
  // Erst jetzt abgeben und bestaetigen: danach sind die Antworten eingefroren, wie in der App.
  check((await admin.from("assessments").update({ submitted_at: now, answers_confirmed_at: now }).eq("id", assessmentId)).error, "Vorhaben abgeben");
  return rows.length;
}

async function main() {
  const { url, anonKey, serviceKey } = requireLocalStack();
  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const anon = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await anon.auth.signInWithPassword({ email: EMAIL, password: PASSWORD });
  if (error || !data.user) throw new Error(`Anmeldung als ${EMAIL} schlug fehl. Erst \`npm run dev:seed\` ausfuehren. (${error?.message ?? "kein Nutzer"})`);
  const userId = data.user.id;
  const team = await admin.from("founder_teams").select("id").eq("name", TEAM_NAME).limit(1).maybeSingle();
  if (!team.data?.id) throw new Error(`Team "${TEAM_NAME}" fehlt. Erst \`npm run dev:seed:reports\` ausfuehren.`);

  await seedValues(admin, userId, team.data.id);
  await seedShortProfile(admin, userId);
  await seedResources(admin, userId);
  const answers = await seedVenture(admin, userId, team.data.id);
  console.log(`Nora Testerin ist ausgefüllt: 5 Werte, Kurzprofil, 3 Ressourcen, ${answers} Antworten zum Vorhaben "${TEAM_NAME}".`);
}

main().catch((reason) => {
  console.error(reason instanceof Error ? reason.message : reason);
  process.exit(1);
});
