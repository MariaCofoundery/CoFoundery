import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Der dritte Weg: ein Hinweis in der Anwendung selbst.
 *
 * GEWUENSCHT AM 21.09.2026, nachdem eine Uebergabe in Align per Mail ankam:
 * "Es waere voll gut, wenn diese Benachrichtigung eben auch in der App
 * angezeigt wird. Oder generell bei Nachrichten so, hey, dein potenzieller
 * Co-Founder hat XY ausgefuellt. Du bist dran."
 *
 * ER HAENGT NICHT AM MAIL-SCHALTER. Mail und Mitteilung haengen an einem
 * gemeinsamen Anspruch (`claim_network_notification`), und der prueft
 * `wants_email_notification`. Das ist fuer sie richtig: Beide gehen an Orte,
 * die wir nicht kennen - ein fremdes Postfach, ein Sperrbildschirm. Der
 * Hinweis in der App geht nirgendwo hin. Er wartet dort, wo die Person
 * ohnehin hinsieht, wenn sie hinsieht. Wer die Mails abbestellt, hat die
 * Anwendung nicht abbestellt - sonst waere das Abstellen der Mails ein
 * stilles Abstellen des Produkts.
 *
 * DIE ZAEHLUNG "HOECHSTENS EINMAL" BRAUCHT DESHALB KEINEN ANSPRUCH: Sie
 * steckt in der Eindeutigkeit je (Empfaenger, Art, Vorgang) in der Tabelle.
 * Ein zweiter Aufruf zum selben Vorgang legt keine zweite Zeile an.
 *
 * WAS ER NICHT ENTHAELT: keinen Text. In der Zeile stehen nur Art, Vorgang und
 * Pfad; die Worte entstehen beim Anzeigen in der Sprache der LESERIN. Eine
 * gespeicherte Formulierung waere in der falschen Sprache, sobald jemand seine
 * Sprache aendert - derselbe Fehler, der am 18.09.2026 bei den Mails behoben
 * wurde.
 */

/**
 * Muss mit dem Constraint `in_app_notices_kind_check` in der Migration
 * 20261033120000 uebereinstimmen. `message` steht ABSICHTLICH nicht darin:
 * Das Postfach zeigt ungelesene Nachrichten schon selbst, je Gespraech mit
 * Zaehler. Eine zweite Liste daneben, die sagt "da ist eine Nachricht", ist
 * kein Hinweis, sondern Rauschen. Weil die Art hier fehlt, verlangt
 * TypeScript in `notifyNetwork` eine ausdrueckliche Ausnahme - die
 * Entscheidung steht damit im Code und nicht nur in einem Kommentar. Waere die Liste hier kuerzer, gaebe es einen
 * Anlass ohne Hinweis; waere sie laenger, liefe ein Hinweis in einen
 * Constraint-Fehler. Ein Test vergleicht beide Listen.
 */
export const IN_APP_NOTICE_KINDS = [
  "contact_request",
  "problem_interest",
  "approach_interest",
  "discovery_intro_request",
  "discovery_intro_accepted",
  "read_my_mind_handoff",
  "founder_in_the_wild_handoff",
  "collaboration_conversation_marker",
  "program_update_due",
  "program_invited",
  "program_review_requested",
  "program_removed",
  "program_reward_unlocked",
  // Teamraum (20270316120000): entstehen in der Datenbank, nicht ueber createInAppNotice.
  "org_task_assigned",
  "org_task_comment",
  "org_task_due",
  // Einladungen an Menschen mit Konto (20270328120000): entstehen in der Datenbank.
  "advisor_org_invited",
  "advisor_person_invited",
  "founder_invited",
  // Aufgaben im Programm (20270329120000): entstehen in der Datenbank.
  "program_task_assigned",
  "program_task_comment",
  // Danke in Connect (20270424120000): entsteht in der Datenbank.
  "connect_thanks",
  // Programm verlaengern und Erinnerung vor dem Ende (20270523120000): entstehen in der Datenbank.
  "program_extension_requested",
  "program_ending",
  // Programmablauf (20270604120000): Frist naht, Programmleitung erinnert, neuer Bereich braucht Zustimmung. Entstehen in der Datenbank.
  "program_step_due",
  "program_step_nudge",
  "program_views_requested",
  // Founder Setup im Team-Arbeitsplatz (20270608120000): Hinweis der Begleitung und Antworten darauf. Entstehen in der Datenbank.
  "program_setup_hint",
  "program_setup_hint_reply",
  // "Neu bei deinen Teams" (20270609120000): fuer die Begleitung. Entstehen in der Datenbank, nennen keine Inhalte.
  "program_team_active",
  "program_compare_ready",
  "program_setup_confirmed",
  "program_step_overdue",
  // Neue Fassung der Vorhaben-Fragen (20270618120000): einmalig fuer alle mit Beta-1-Abgabe, erledigt sich mit der Abgabe der Beta 2.
  "venture_questions_extended",
  // Neue Antworten bei C05 „Ab wann sollten die anderen hauptberuflich dabei sein?“ (20270619120000): einmalig fuer alle, die C05 schon beantwortet haben.
  "venture_payout_option_added",
  // Neue Antwort bei C06 „Gleiche Zeit bei gleichen Anteilen“ (20270620120000): einmalig fuer alle, die C06 schon beantwortet haben.
  "venture_time_option_added",
  // Neue freiwillige Frage C12 „erwartete Stunden spaeter“ (20270621120000): einmalig fuer alle, die C09 schon beantwortet haben.
  "venture_hours_question_added",
  // Eine Notiz der Begleitung ist fuers Team sichtbar geworden (20270622120000).
  "program_note_shared",
  // Maria hat ueber die Aufnahme als Advisor entschieden (20270627120000). Der Satz sagt nur, DASS entschieden ist.
  "expert_admission_decided",
  // Melden und Moderation (20270628120000): eine Nachricht der Moderation an die Person (Hinweis, Anhoerung, Verwarnung,
  // Sperre, Einspruch) und die Rueckmeldung an Meldende, dass sich jemand gekuemmert hat. Beide ohne Inhalt.
  "moderation_message",
  "report_handled",
  // Ein Paket wurde geprueft (20270630120000): freigegeben oder mit Hinweis zurueck. Der Hinweis steht im Tool.
  "expert_package_reviewed",
  // Tuer Fachleute (20270701120000): Anfrage, Antwort, Erinnerung, Ablauf, Auto-Pause, Buchung, Rueckmeldung.
  // Alle ohne Inhalt; was passiert ist, steht im Tool.
  "expert_request_new",
  "expert_request_withdrawn",
  "expert_request_answered",
  "expert_request_reminder",
  "expert_request_expired",
  "expert_auto_paused",
  "expert_booking_new",
  "expert_booking_changed",
  "expert_feedback_asked",
  "expert_feedback_new",
  "expert_agreement_new",
  // Angebote von Made2Found (20270709120000): neue Anfrage ans Team, Antwort an die Person. Beide ohne Inhalt.
  "offer_request_new",
  "offer_request_answered",
  // Anfrage von der oeffentlichen Seite, ohne Konto (20270710120000): nur ans Team, ohne Inhalt.
  "offer_public_request_new",
  // Nach einer angenommenen Anfrage bietet die Fachperson Begleitung an (20270714120000). Ohne Inhalt; was sie sehen
  // moechte, steht unter "Konto", und jede Person entscheidet selbst.
  "expert_accompaniment_offered",
] as const;

export type InAppNoticeKind = (typeof IN_APP_NOTICE_KINDS)[number];

export async function createInAppNotice(
  client: SupabaseClient,
  params: {
    kind: InAppNoticeKind;
    recipientUserId: string;
    /** Die echte Zeile, um die es geht - die Datenbank rechnet sie nach. */
    subjectId: string;
    /** Wohin ein Antippen fuehrt. Ein Pfad, keine vollstaendige Adresse. */
    path: string;
  }
) {
  try {
    const { data } = await client.rpc("create_in_app_notice", {
      p_kind: params.kind,
      p_recipient_user_id: params.recipientUserId,
      p_subject_id: params.subjectId,
      p_path: params.path,
    });
    return data === true;
  } catch {
    // Bewusst stumm, wie bei Mail und Mitteilung: Ein Hinweis ist eine
    // Beigabe und darf die Handlung nicht mit sich reissen, die ihn ausgeloest
    // hat. Wer eine Anfrage gestellt hat, hat sie gestellt.
    return false;
  }
}

/**
 * Einen eigenen Hinweis zuruecknehmen, wenn der Anlass verschwindet.
 *
 * Der Fall, fuer den es gebaut ist: jemand entfernt seine Markierung
 * "darueber moechte ich sprechen". Ein Hinweis, der dann stehen bleibt,
 * schickt die andere Person zu einem Gespraechspunkt, den es nicht mehr gibt.
 *
 * Geloescht wird nur die eigene Zeile - das prueft die Funktion in der
 * Datenbank, nicht diese hier.
 */
export async function withdrawInAppNotice(
  client: SupabaseClient,
  params: { kind: InAppNoticeKind; recipientUserId: string; subjectId: string }
) {
  try {
    const { data } = await client.rpc("withdraw_in_app_notice", {
      p_kind: params.kind,
      p_recipient_user_id: params.recipientUserId,
      p_subject_id: params.subjectId,
    });
    return data === true;
  } catch {
    return false;
  }
}
