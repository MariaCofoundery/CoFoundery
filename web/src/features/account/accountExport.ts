import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Was in den Export gehoert.
 *
 * Jede Zeile ist eine Tabelle und die Spalte, in der die Person steht. Alles
 * wird mit dem NORMALEN Client der Person gelesen, nicht mit dem
 * Service-Role-Schluessel. Das ist die eigentliche Konstruktion hier:
 *
 *   Die Zeilensicherheit beantwortet die Frage "was gehoert dieser Person"
 *   bereits an jeder Tabelle, und zwar schon heute und geprueft. Ein Export
 *   mit privilegiertem Zugriff muesste dieselbe Frage ein zweites Mal
 *   beantworten - und jede Abweichung waere eine Datenpanne.
 *
 * Die Spalte steht trotzdem dabei: Ohne sie kaemen bei Tabellen mit zwei
 * Beteiligten - Gespraeche, Kontaktanfragen - auch die Zeilen der anderen
 * Person mit, weil RLS sie ihr zu Recht zeigt.
 */
const EXPORTED_TABLES = [
  { table: "person_core", column: "user_id" },
  // Zettel der Begleitung, die man selbst geschrieben hat (Notizblock, 09.12.2026).
  { table: "program_notes", column: "author_user_id" },
  { table: "profiles", column: "user_id" },
  { table: "research_consent_preferences", column: "user_id" },
  // Das Zustimmungsprotokoll (seit 20270707120000 im Export): Kodex, Nutzungsbedingungen, Programm, Block 8 und mehr -
  // jede Zustimmung und jeder Widerruf mit Textfassung und Zeitpunkt. Dazu das Protokoll der Forschungs-Einwilligung.
  // Zustimmungen, die eine andere Person betreffen (actor_user_id), stehen in deren Export.
  { table: "consent_events", column: "user_id" },
  { table: "research_consent_audit_log", column: "user_id" },
  { table: "notification_opt_outs", column: "user_id" },
  // Zustimmungen fuer Mails (Vorschlaege, Check-in, Programm-Updates), Newsletter mit Nachweis (Anfrage, Bestaetigung, Abmeldung) und die Erinnerung nach dem Einstieg (seit 20270430).
  { table: "notification_opt_ins", column: "user_id" },
  { table: "newsletter_subscriptions", column: "user_id" },
  { table: "onboarding_reminders", column: "user_id" },
  // Feierabend-Zeiten (seit 20270317120000).
  { table: "notification_quiet_hours", column: "user_id" },
  // Rhythmus der Benachrichtigungen (seit 20270510120000). Das Buendel-Fenster ist ein fluechtiger Zaehler und bleibt draussen.
  { table: "notification_delivery_prefs", column: "user_id" },
  // Welche Mitteilungen der Plattform diese Person gesehen oder weggeklickt hat.
  { table: "announcement_receipts", column: "user_id" },

  { table: "assessments", column: "user_id" },
  { table: "person_capability_entries", column: "user_id" },
  { table: "capability_interview_sessions", column: "user_id" },
  { table: "person_strengths", column: "user_id" },
  { table: "direction_statements", column: "user_id" },
  { table: "person_resources", column: "user_id" },
  { table: "person_alignment_snapshots", column: "user_id" },
  { table: "person_section_marks", column: "user_id" },
  // Seit 20270707120000 (Datenexport lueckenlos): Werte, Kurzprofil, Wuensche fuer die Suche, Tueren ins Netzwerk,
  // Netzwerk-Mitgliedschaft, eigene Freigaben fuers Teamprofil und Hinweise zur Kontoloeschung.
  { table: "person_values", column: "user_id" },
  { table: "person_value_settings", column: "user_id" },
  { table: "person_value_team_shares", column: "user_id" },
  { table: "person_short_profiles", column: "user_id" },
  { table: "discovery_alignment_topics", column: "user_id" },
  { table: "discovery_preference_sets", column: "user_id" },
  { table: "network_doors", column: "user_id" },
  { table: "network_memberships", column: "user_id" },
  { table: "network_introduction_outcomes", column: "user_id" },
  { table: "founder_only_accounts", column: "user_id" },
  { table: "team_profile_shares", column: "owner_user_id" },
  { table: "account_deletion_notices", column: "recipient_user_id" },
  // KI-Auftraege zur eigenen Person: nur Art, Stand und Zeitpunkte, kein Inhalt.
  { table: "ai_jobs", column: "subject_user_id" },
  // Freigaben, die andere einem selbst gegeben haben (wer sieht wessen Ergebnis, ist Teil der Auskunft).
  { table: "alignment_shares", column: "recipient_user_id" },
  // Als Advisor: eigene Notizen und Wiedervorlagen, eigene Einrichtung, eigener Gaststatus.
  { table: "advisor_follow_ups", column: "advisor_user_id" },
  { table: "advisor_private_notes", column: "advisor_user_id" },
  { table: "advisor_setup_state", column: "user_id" },
  { table: "advisor_org_guests", column: "user_id" },
  { table: "commitment_lab_founder_entries", column: "user_id" },
  // Testprojekt: eigene Zeilen. Antworten der anderen Person gehoeren ihr und sind nicht dabei.
  { table: "relationship_test_projects", column: "created_by_user_id" },
  { table: "relationship_test_project_agreements", column: "user_id" },
  { table: "relationship_test_project_responses", column: "user_id" },
  // "Das bringe ich ein" (seit 20270309120000): nur der eigene Beitrag.
  { table: "relationship_test_project_contributions", column: "user_id" },
  // Check-in: eigene Antworten, Abgaben und Rueckblick. Die der anderen gehoeren ihnen.
  { table: "team_check_in_answers", column: "user_id" },
  { table: "team_check_in_submissions", column: "user_id" },
  { table: "team_check_in_retro_invites", column: "user_id" },
  { table: "team_check_in_retro_answers", column: "user_id" },
  // Austritt: nur die eigene Wahl zur Frage "Wie geht es weiter?".
  { table: "team_departure_choices", column: "user_id" },
  // Finanzierungs-Wegweiser: nur "wer hat einen Status zuletzt gesetzt".
  { table: "team_financing_items", column: "updated_by_user_id" },
  { table: "team_financing_notes", column: "updated_by_user_id" },
  // Erwartungsabgleich: die eigenen Antworten und Abgaben.
  { table: "team_financing_alignment_answers", column: "user_id" },
  { table: "team_financing_alignment_submissions", column: "user_id" },
  { table: "founder_team_setup_discussion_entries", column: "author_user_id" },
  // Teamraum einer Organisation (seit 20270312120000): angelegte Aufgaben, eigene Kommentare und die
  // eigene Angabe unter "Wer macht was". Lesbar, solange die Mitgliedschaft aktiv ist.
  { table: "advisor_org_tasks", column: "created_by_user_id" },
  // Wer ist wer, Seitenleiste, Aufgaben/Ziele im Programm (20270327-20270331): nur die eigenen Zeilen.
  { table: "advisor_org_member_cards", column: "user_id" },
  { table: "advisor_nav_prefs", column: "user_id" },
  { table: "advisor_nav_org_pins", column: "user_id" },
  { table: "founder_team_invite_links", column: "created_by_user_id" },
  { table: "invite_links", column: "user_id" },
  { table: "signup_sources", column: "user_id" },
  // Advisor-Stufen und Aufnahme (20270627120000). Die Notizen zur Aufnahme gehoeren NICHT dazu: Sie sind Marias Arbeitsnotiz.
  { table: "advisor_admissions", column: "user_id" },
  { table: "advisor_tiers", column: "user_id" },
  { table: "advisor_tier_events", column: "user_id" },
  // Melden und Moderation (20270628120000): eigene Meldungen, eigene Anhoerungen und Einsprueche. Die Massnahmen gegen
  // einen selbst kommen unten ueber get_my_moderation (mit der Nachricht an die Person, ohne den internen Grund).
  { table: "safety_reports", column: "reporter_user_id" },
  { table: "moderation_statements", column: "user_id" },
  { table: "moderation_appeals", column: "user_id" },
  // Profil und Pakete der Fachleute (20270630120000), mit allen Fassungen und den Hinweisen aus der Pruefung.
  { table: "advisor_public_profiles", column: "user_id" },
  { table: "expert_packages", column: "user_id" },
  { table: "expert_package_versions", column: "user_id" },
  // Eigene Rueckmeldungen an Paketen (20270701120000).
  { table: "package_feedback", column: "author_user_id" },
  // Eigene Vereinbarungen zur Provision (20270703120000). Marias Notiz dazu gehoert NICHT dazu (expert_agreement_notes).
  { table: "expert_commission_agreements", column: "user_id" },
  // Angebote von Made2Found (20270709120000): eigene Anfragen (mit der Antwort des Teams, ohne dessen Notiz) und wo man
  // als Leitung eines Angebots eingetragen ist. Die Notiz zu einer Anfrage gehoert NICHT dazu (m2f_offer_request_notes).
  { table: "m2f_offer_requests", column: "user_id" },
  { table: "m2f_offer_leads", column: "user_id" },
  { table: "founder_nav_prefs", column: "user_id" },
  { table: "research_consent_prompt_seen", column: "user_id" },
  { table: "feedback_moments", column: "user_id" },
  { table: "team_program_tasks", column: "created_by_user_id" },
  { table: "team_program_task_comments", column: "author_user_id" },
  { table: "team_program_goals", column: "created_by_user_id" },
  { table: "advisor_org_task_comments", column: "author_user_id" },
  { table: "advisor_org_task_assignees", column: "user_id" },
  // Event-Kalender (20270323120000): eigene Vorschlaege und Gemerktes.
  { table: "ecosystem_events", column: "submitted_by_user_id" },
  { table: "ecosystem_event_saves", column: "user_id" },
  { table: "advisor_org_member_presence", column: "user_id" },
  { table: "advisor_org_pages", column: "created_by_user_id" },
  // Teamraum-Chat (seit 20270318120000): eigene Nachrichten und Gelesen-Staende.
  { table: "advisor_org_chat_messages", column: "author_user_id" },
  { table: "advisor_org_chat_reads", column: "user_id" },
  // Chat Stufe 2 (seit 20270321120000): eigene Reaktionen, Gruppenmitgliedschaften, angelegte Gruppen.
  { table: "advisor_org_chat_reactions", column: "user_id" },
  { table: "advisor_org_chat_members", column: "user_id" },
  { table: "advisor_org_chats", column: "created_by_user_id" },
  // Social-Media-Kalender (seit 20270319120000): angelegte Postings und Kampagnen.
  { table: "advisor_org_posts", column: "created_by_user_id" },
  { table: "advisor_org_campaigns", column: "created_by_user_id" },
  // Foerderauflagen (seit 20270314120000): angelegte Foerderungen, Auflagen, Nachweise und festgehaltene Staende.
  { table: "advisor_org_grants", column: "created_by_user_id" },
  { table: "advisor_org_requirements", column: "created_by_user_id" },
  { table: "advisor_org_requirement_entries", column: "created_by_user_id" },
  { table: "advisor_org_funding_snapshots", column: "taken_by_user_id" },
  { table: "founder_team_members", column: "user_id" },
  // Was die Person freigegeben hat: wer es sieht, ist Teil der Auskunft.
  { table: "assessment_team_shares", column: "owner_user_id" },
  { table: "team_shares", column: "owner_user_id" },
  // Emotionale Kompetenzen: die eigenen Teamfreigaben je Bereich (seit 20270601120000).
  { table: "ec_team_shares", column: "owner_user_id" },
  { table: "advisor_person_grants", column: "subject_user_id" },

  { table: "founder_discovery_profiles", column: "user_id" },
  { table: "founder_search_preferences", column: "user_id" },
  { table: "saved_searches", column: "user_id" },
  { table: "founder_discovery_saves", column: "owner_user_id" },
  { table: "discovery_intro_requests", column: "requester_user_id" },

  { table: "network_profiles", column: "user_id" },
  { table: "network_listings", column: "owner_user_id" },
  { table: "network_ventures", column: "owner_user_id" },
  { table: "network_problems", column: "author_user_id" },
  { table: "network_problem_approaches", column: "author_user_id" },
  { table: "network_contact_requests", column: "sender_user_id" },
  { table: "network_problem_interests", column: "user_id" },
  { table: "network_problem_confirmations", column: "user_id" },
  { table: "connect_suggestions", column: "recipient_user_id" },
  { table: "in_app_notices", column: "recipient_user_id" },
  { table: "product_feedback", column: "user_id" },

  // Fruehere Fassungen (seit 03.11.2026 im Export): eigene Zeilen, solange sie
  // gespeichert sind. Umstiegsentscheidungen, eigene Matching-Eingaben, und als
  // Advisor die eigenen Zugaenge zu Paaren. (matching_session_participants fehlt
  // bewusst: Ihre Leseregel verweist auf sich selbst und bricht jeden direkten
  // Lesezugriff mit "infinite recursion" ab.)
  { table: "instrument_transitions", column: "user_id" },
  { table: "invitation_matching_inputs", column: "user_id" },
  { table: "relationship_advisors", column: "advisor_user_id" },
  { table: "founder_alignment_workbook_advisors", column: "advisor_user_id" },
] as const;

/**
 * Tabellen mit zwei Beteiligten in zwei Spalten (Einladungen: wer einlud, wer
 * eingeladen wurde; Beziehungen: die beiden Personen). Gelesen werden nur Zeilen,
 * in denen die Person selbst steht - in einer der beiden Spalten.
 */
const PAIR_TABLES = [
  { table: "invitations", columns: ["inviter_user_id", "invitee_user_id"] },
  { table: "relationships", columns: ["user_a_id", "user_b_id"] },
  // Dank in Connect: was ich ausgesprochen habe und was mir gesagt wurde (beide Seiten sehen ihren Dank).
  { table: "network_thanks", columns: ["thanker_user_id", "helper_user_id"] },
  // Anfragen an Fachleute und Buchungen (20270701120000): beide Seiten lesen ihre Zeilen.
  { table: "expert_requests", columns: ["requester_user_id", "expert_user_id"] },
  { table: "expert_bookings", columns: ["requester_user_id", "expert_user_id"] },
  // Empfehlungen im Netzwerk: selbst geschrieben oder ueber einen selbst (mit Zustimmung). Seit 20270707120000.
  { table: "network_recommendations", columns: ["author_user_id", "subject_user_id"] },
] as const;

/**
 * Tabellen, die keine Personenspalte tragen, sondern an einer Elterntabelle der
 * Person haengen: die Antworten an `assessments`, die Belege an den
 * Faehigkeitseintraegen, die Interview-Runden an den Interview-Sitzungen. Ohne
 * sie waeren genau die Inhalte nicht im Export, die jemand am ehesten wiederhaben
 * will. Gelesen wird wieder mit dem Client der Person; die Eltern-IDs stammen
 * aus deren eigenen Zeilen.
 */
const CHILD_TABLES = [
  { table: "alignment_answers", column: "assessment_id", parent: "assessments" },
  // Die Antworten des frueheren v1-Fragebogens und der Antwortverlauf je Frage.
  { table: "assessment_answers", column: "assessment_id", parent: "assessments" },
  { table: "alignment_item_views", column: "assessment_id", parent: "assessments" },
  // Wem man das eigene Ergebnis freigegeben hat (seit 20270707120000).
  { table: "alignment_shares", column: "assessment_id", parent: "assessments" },
  // Wer zu den eigenen Beziehungen als Advisor eingetragen ist ("wer es sieht").
  { table: "relationship_advisors", column: "relationship_id", parent: "relationships" },
  { table: "person_capability_evidence", column: "entry_id", parent: "person_capability_entries" },
  { table: "capability_interview_turns", column: "session_id", parent: "capability_interview_sessions" },
] as const;

/**
 * Vier Bereiche, die normale Konten nicht direkt lesen duerfen: die eigenen gesendeten Nachrichten, die eigenen
 * Sperren, die eigenen Sitzungen der Arbeitsweise-Befragung und die eigenen Forschungsantworten. Sie kommen ueber
 * `export_my_restricted_data` - eine schmale Funktion, die nur Zeilen der aufrufenden Person liefert. Vorher stand
 * hier im Export "permission denied", und die Daten fehlten (Art. 15 und 20 DSGVO).
 */
export const ACCOUNT_EXPORT_RESTRICTED_TABLES = [
  "network_messages",
  "network_blocks",
  "workstyle_pretest_sessions",
  "workstyle_research_responses",
  // Programm: die eigenen Zustimmungen und Eintraege.
  "team_program_consents",
  "team_program_updates",
  "team_program_milestones",
  "team_program_profiles",
  // Liefert die Funktion seit 20270214120000; fehlte bis 03.11.2026 in dieser Liste.
  "team_program_org_data",
  // Stempel der Check-in-Erinnerung (nur "es wurde erinnert", kein Inhalt). Die
  // Tabelle ist fuer Konten geschlossen; direkt gelesen stand hier "permission denied".
  "team_check_in_reminders",
  // Die eigenen Zusagen zu Programm-Veranstaltungen (seit 20270307120000).
  "team_program_event_rsvps",
  // Emotionale Kompetenzen (seit 20270531120000): Durchgaenge, Antworten und Block 8 - nur ueber die Funktion.
  "ec_runs",
  "ec_answers",
  "ec_strain_answers",
  // Programmablauf (seit 20270604120000): eigene Zustimmungen zu neuen Bereichen und eigene Erinnerungsstempel.
  "team_program_view_consents",
  "program_step_reminders",
  // Founder Setup im Team-Arbeitsplatz (seit 20270608120000): selbst geschriebene Hinweise und Antworten.
  "program_setup_hints",
  "program_setup_hint_replies",
] as const;

/**
 * Der Rest (seit 20270707120000, "Datenexport lueckenlos"): alle uebrigen Tabellen mit einer Kontospalte, gelesen ueber
 * `export_my_linked_rows` nach einer festen Liste in der Datenbank (account_export_linked_spec). Dort stehen auch die
 * ausgeblendeten Spalten (Einladungsschluessel, Schluessel fuer Mitteilungen aufs Handy, interne Notiz der Moderation).
 *
 * Was bewusst NICHT in den Export gehoert und warum, steht je Spalte im Waechter supabase/tests/account_export_coverage.sql.
 * Eine neue Tabelle mit Kontospalte laesst ihn fehlschlagen, bis sie hier, in einer der Funktionen oder dort mit Grund
 * eingeordnet ist.
 */
export const ACCOUNT_EXPORT_LINKED_RPC = "export_my_linked_rows";

export type AccountExport = {
  exportiertAm: string;
  hinweis: string;
  bewusstNichtDabei: string[];
  daten: Record<string, unknown[]>;
  nichtEnthalten: { tabelle: string; grund: string }[];
};

const HINWEIS =
  "Dieser Export enthaelt, was unter deinem Konto gespeichert ist: deine Angaben und Antworten, deine Freigaben und Zustimmungen (mit Textfassung und Zeitpunkt), was du geschrieben oder angelegt hast, auch als Advisor in einem Programm, und wo dein Konto in den Daten anderer vermerkt ist. Nachrichten anderer Menschen sind nicht dabei - auch nicht in Gespraechen, an denen du beteiligt warst: Sie gehoeren der Person, die sie geschrieben hat. Deine Belege aus der Faehigkeitsaufstellung sind dabei - ausser dir bekommt sie niemand zu sehen. Was sonst bewusst fehlt, steht unter bewusstNichtDabei. Wenn du wissen willst, was darueber hinaus ueber dich gespeichert ist, schreib uns.";

/**
 * Was bewusst fehlt, in Worten fuer die Person (Art. 15: verstaendlich). Die Spalten dazu stehen im Waechter
 * (account_export_coverage.sql); aendert sich dort ein Grund, gehoert er auch hierher.
 */
const BEWUSST_NICHT_DABEI = [
  "Nachrichten, Kontaktanfragen und Rueckmeldungen, die andere Menschen geschrieben haben - auch an dich. Sie gehoeren der Person, die sie geschrieben hat.",
  "Meldungen und Blockierungen, die dich betreffen. Wer etwas meldet oder blockiert, bleibt geschuetzt. Massnahmen der Moderation gegen dich sind dabei, mit der Nachricht an dich.",
  "Persoenliche Arbeitsnotizen von Advisors ueber dich und Vermerke des Plattform-Teams, etwa aus der Aufnahme oder der Pruefung von Paketen.",
  "Gemeinsame Dokumente aus frueheren Fassungen (Workbooks, Paarberichte, Matching-Raeume). Sie enthalten auch Angaben einer anderen Person; du kannst sie in der App weiter ansehen.",
  "Kontaktlisten einer Organisation mit Angaben Dritter, auch wenn du sie angelegt hast.",
  "Technische Schluessel: Zugangscodes von Einladungen und die Schluessel fuer Mitteilungen aufs Handy. In einer Datei waeren sie nur ein Risiko.",
  "Zwischenspeicher, die aus deinen Antworten neu berechnet werden, und technische Zaehler ohne Inhalt. Deine Antworten selbst sind dabei.",
] as const;


/** Spalten, die nie in den Export kommen, gleich aus welcher Tabelle: Zugangsschluessel als Hash. */
export const ACCOUNT_EXPORT_SECRET_COLUMN = /token_hash$/;

export function withoutSecrets(row: unknown): unknown {
  if (!row || typeof row !== "object" || Array.isArray(row)) return row;
  return Object.fromEntries(Object.entries(row as Record<string, unknown>).filter(([key]) => !ACCOUNT_EXPORT_SECRET_COLUMN.test(key)));
}

/**
 * Sammelt die Daten einer Person.
 *
 * Schlaegt eine einzelne Tabelle fehl - weil sie umbenannt wurde oder die
 * Spalte anders heisst -, bricht der Export NICHT ab. Er nennt die Tabelle
 * stattdessen unter `nichtEnthalten`. Ein Export, der wegen einer Tabelle gar
 * nicht entsteht, hilft niemandem; einer, der stillschweigend weniger
 * enthaelt, ist schlimmer.
 */
export async function buildAccountExport(
  client: SupabaseClient,
  userId: string
): Promise<AccountExport> {
  const daten: Record<string, unknown[]> = {};
  const nichtEnthalten: { tabelle: string; grund: string }[] = [];

  for (const { table, column } of EXPORTED_TABLES) {
    const { data, error } = await client.from(table).select("*").eq(column, userId);
    if (error) {
      nichtEnthalten.push({ tabelle: table, grund: error.message });
      continue;
    }
    daten[table] = data ?? [];
  }

  for (const { table, columns } of PAIR_TABLES) {
    const { data, error } = await client
      .from(table)
      .select("*")
      .or(columns.map((column) => `${column}.eq.${userId}`).join(","));
    if (error) {
      nichtEnthalten.push({ tabelle: table, grund: error.message });
      continue;
    }
    daten[table] = data ?? [];
  }

  for (const { table, column, parent } of CHILD_TABLES) {
    const parents = (daten[parent] ?? []) as { id?: string }[];
    const ids = parents.map((row) => row.id).filter((id): id is string => typeof id === "string");
    if (ids.length === 0) {
      daten[table] = daten[table] ?? [];
      continue;
    }
    const { data, error } = await client.from(table).select("*").in(column, ids);
    if (error) {
      nichtEnthalten.push({ tabelle: table, grund: error.message });
      continue;
    }
    // Steht die Tabelle schon aus einer anderen Richtung im Export (z. B.
    // relationship_advisors als Advisor), kommen die Zeilen dazu, ohne doppelt.
    const seen = new Set((daten[table] ?? []).map((row) => JSON.stringify(row)));
    daten[table] = [...(daten[table] ?? []), ...(data ?? []).filter((row) => !seen.has(JSON.stringify(row)))];
  }

  const restricted = await client.rpc("export_my_restricted_data");
  if (restricted.error || !restricted.data || typeof restricted.data !== "object") {
    for (const table of ACCOUNT_EXPORT_RESTRICTED_TABLES) {
      nichtEnthalten.push({ tabelle: table, grund: restricted.error?.message ?? "no_data" });
    }
  } else {
    const rows = restricted.data as Record<string, unknown>;
    for (const table of ACCOUNT_EXPORT_RESTRICTED_TABLES) {
      daten[table] = Array.isArray(rows[table]) ? (rows[table] as unknown[]) : [];
    }
  }

  // Alle uebrigen eigenen Zeilen (seit 20270707120000). Steht eine Tabelle schon aus einer anderen Richtung im Export,
  // kommen die Zeilen dazu, ohne doppelt.
  const linked = await client.rpc(ACCOUNT_EXPORT_LINKED_RPC);
  const linkedData = linked.data as { tables?: Record<string, unknown>; errors?: { tabelle?: string; grund?: string }[] } | null;
  if (linked.error || !linkedData || typeof linkedData.tables !== "object" || linkedData.tables === null) {
    nichtEnthalten.push({ tabelle: ACCOUNT_EXPORT_LINKED_RPC, grund: linked.error?.message ?? "no_data" });
  } else {
    for (const [table, rows] of Object.entries(linkedData.tables)) {
      if (!Array.isArray(rows)) continue;
      const seen = new Set((daten[table] ?? []).map((row) => JSON.stringify(row)));
      daten[table] = [...(daten[table] ?? []), ...rows.filter((row) => !seen.has(JSON.stringify(row)))];
    }
    for (const failed of linkedData.errors ?? []) {
      nichtEnthalten.push({ tabelle: String(failed.tabelle ?? "?"), grund: String(failed.grund ?? "error") });
    }
  }

  // Massnahmen der Moderation und eine geltende Sperre: so, wie die Person sie auf /moderation sieht.
  const moderation = await client.rpc("get_my_moderation");
  if (moderation.error || !moderation.data || typeof moderation.data !== "object") {
    nichtEnthalten.push({ tabelle: "moderation_actions", grund: moderation.error?.message ?? "no_data" });
  } else {
    const view = moderation.data as { actions?: unknown[]; restriction?: unknown };
    daten.moderation_actions = Array.isArray(view.actions) ? view.actions : [];
    daten.account_restrictions = view.restriction ? [view.restriction] : [];
  }

  // Zugangsschluessel von Einladungen gehoeren in keine Datei - auch nicht als Hash und auch nicht aus Tabellen, die
  // seit jeher mit dem Konto der Person gelesen werden (invitations, founder_team_invite_links, relationship_advisors ...).
  for (const table of Object.keys(daten)) {
    daten[table] = daten[table].map(withoutSecrets);
  }

  return {
    exportiertAm: new Date().toISOString(),
    hinweis: HINWEIS,
    bewusstNichtDabei: [...BEWUSST_NICHT_DABEI],
    daten,
    nichtEnthalten,
  };
}

export const ACCOUNT_EXPORT_TABLES = EXPORTED_TABLES;
export const ACCOUNT_EXPORT_CHILD_TABLES = CHILD_TABLES;
export const ACCOUNT_EXPORT_PAIR_TABLES = PAIR_TABLES;
