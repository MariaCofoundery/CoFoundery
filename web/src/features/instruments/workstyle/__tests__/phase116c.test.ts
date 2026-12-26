import { withWorkstyleCopy } from "@/features/instruments/workstyle/__tests__/localizedSource";
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { RESEARCH_SETS, RESEARCH_SET_VERSION, REVISED_RESEARCH_ITEMS, researchSetItems, workstyleV3Item } from "@/features/instruments/workstyle/researchSets";
import { parseWorkstyleV3Answer } from "@/features/instruments/workstyle/answers";
import { WORKSTYLE_PRETEST_V3 } from "@/features/instruments/workstyle/registry";

/**
 * Phase 11.6C - 29 Core + optional 8 Entwicklungsfragen (Set A oder B), gemischt.
 * Zuteilung, Reihenfolge und Abschluss pruefen die pgTAP-Tests in
 * supabase/tests/workstyle_research_wave1.sql.
 */

const src = (p: string) => readFileSync(p, "utf8");
const code = (p: string) => withWorkstyleCopy(src(p)).replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ").replace(/(^|[^:])\/\/.*$/gm, "$1");
const MIGRATION = "../supabase/migrations/20261118140000_workstyle_research_wave1.sql";
const FLOW = "src/features/instruments/workstyle/WorkstyleProfileFlow.tsx";
const SPEC = JSON.parse(src("docs/founder-workstyle-research-sets-1.0.0.json"));

test("Sets exakt wie beschlossen, nur ORG-06 als Anchor", () => {
  assert.equal(RESEARCH_SET_VERSION, "research-sets/1.0.0");
  assert.deepEqual([...RESEARCH_SETS.A], ["ORG-06", "EXP-05", "EVI-R1", "AMB-06", "EL-03r", "VOICE-R1", "ORG-05", "DEC-02"]);
  assert.deepEqual([...RESEARCH_SETS.B], ["ORG-06", "EXP-R1", "VOICE-06", "AMB-03", "EVI-04r", "EL-06r", "AMB-R1", "FS-R2"]);
  assert.deepEqual(RESEARCH_SETS.A.filter(key => RESEARCH_SETS.B.includes(key)), ["ORG-06"]);
  for (const set of ["A", "B"] as const) assert.ok(researchSetItems(set).every(item => item.usage === "research_only" && item.product_status === "excluded"));
});

test("Set-Datei, Migration und Code stimmen ueberein", () => {
  const sql = src(MIGRATION);
  for (const set of ["A", "B"] as const) assert.match(sql, new RegExp(`when '${set}' then array\\['${SPEC.sets[set].join("','")}'\\]`));
  // Die ueberarbeiteten Items stehen byte-genau als Definition in der Migration.
  for (const item of SPEC.revised_items) assert.ok(sql.includes(`'${JSON.stringify(item)}'::jsonb`), item.item_key);
  assert.deepEqual(REVISED_RESEARCH_ITEMS.map(item => item.item_key), ["EVI-04r", "EL-03r", "EL-06r"]);
});

test("Ueberarbeitete Items: eigene Schluessel, Original bleibt, Konstrukt und Format gleich", () => {
  for (const item of SPEC.revised_items) {
    const original = WORKSTYLE_PRETEST_V3.items.find(candidate => candidate.item_key === item.revision_of)!;
    assert.ok(original, item.revision_of);
    assert.equal(item.area_key, original.area_key);
    assert.equal(item.construct, original.construct);
    assert.equal(item.response_format, original.response_format);
    assert.notEqual(item.prompt, original.prompt);
    assert.equal(WORKSTYLE_PRETEST_V3.items.some(candidate => candidate.item_key === item.item_key), false, "nicht im Core-Manifest");
  }
  // EL-03r: vier klar unterschiedliche naechste Schritte, ohne die EVI-nahe Ursachen-Option.
  assert.equal(workstyleV3Item("EL-03r")!.options!.length, 4);
  assert.doesNotMatch(JSON.stringify(workstyleV3Item("EL-03r")), /wodurch es entstanden/);
  assert.equal(workstyleV3Item("EVI-04r")!.options!.length, 5);
  assert.match(workstyleV3Item("EL-06r")!.prompt, /was du beim nächsten Versuch gezielt anders prüfst/);
  // Antworten auf ueberarbeitete Items werden wie alle anderen geprueft.
  assert.equal(parseWorkstyleV3Answer("EL-03r", "8.4-v0.4", { response_value: null, response_option: "D", missing_reason: null, rendered_order: null }).response_option, "D");
  assert.throws(() => parseWorkstyleV3Answer("EL-03r", "8.4-v0.4", { response_value: null, response_option: "E", missing_reason: null, rendered_order: null }));
});

test("Core-Manifest und Core-Items unveraendert", () => {
  // Nur Anweisungen ausserhalb von Funktionsruempfen: keine Datenaenderung an Core, Freigaben oder Instrumenten.
  const sql = code(MIGRATION).replace(/\$\$[\s\S]*?\$\$/g, " ");
  assert.doesNotMatch(sql, /manifest_version\s*=\s*'3\.[1-9]|update public\.workstyle_item_versions|delete from public\.workstyle_item_versions/i);
  assert.doesNotMatch(sql, /insert into public\.(alignment_shares|alignment_answers|instruments)/i);
  for (const item of SPEC.revised_items) assert.equal(item.usage, "research_only");
  assert.equal(WORKSTYLE_PRETEST_V3.items.length, 52);
});

test("Einstieg: warm, faire Wahl zwischen 29 und 37, nichts vorausgewaehlt", () => {
  const flow = code(FLOW);
  assert.match(flow, /Mach’s dir kurz bequem\./);
  assert.match(flow, /nicht so, wie es ideal klingen würde/);
  assert.match(flow, /Dein Arbeitsprofil basiert auf\s+\{coreItems\.length\}\s+Situationen\./);
  assert.match(flow, /die zusätzlichen Fragen werden ganz normal zwischen die anderen gemischt/);
  assert.match(flow, /\["profile", "Nur mein Arbeitsprofil"/);
  assert.match(flow, /\["research", "Ja, ich unterstütze die Weiterentwicklung"/);
  assert.match(flow, /useState<"profile" \| "research" \| null>\(null\)/);
  assert.match(flow, /const \[consent, setConsent\] = useState\(false\)/);
  assert.match(flow, /disabled=\{pending \|\| !choice \|\| \(choice === "research" && !consent\)\}/);
  // Beide Wege sehen gleich aus: eine Karte je Weg, derselbe Startknopf.
  assert.equal((flow.match(/Los geht’s/g) ?? []).length, 1);
});

test("Ein gemeinsamer Fragebogen: gespeicherte Reihenfolge, keine Forschungsmarkierung, kein Zufall im Client", () => {
  const flow = code(FLOW);
  assert.match(flow, /return order && order\.some\(isCore\) \? order : coreItems;/);
  assert.doesNotMatch(flow, /Forschungsfrage/);
  assert.doesNotMatch(flow + code("src/features/instruments/workstyle/researchSets.ts"), /Math\.random|shuffle|sort\(\(\) =>/);
});

test("Abschluss 37 und Zwischenstand bei offenen Entwicklungsfragen", () => {
  const flow = code(FLOW);
  assert.match(flow, /Geschafft – danke\./);
  assert.match(flow, /Dein Arbeitsprofil ist fertig, und du hast uns zusätzlich bei der Weiterentwicklung unterstützt\./);
  assert.match(flow, /Deine\s+\{DEVELOPMENT_COUNT\}\s+Entwicklungsantworten verändern deinen aktuellen Report nicht\./);
  assert.match(flow, /Dein Arbeitsprofil ist fertig\./);
  assert.match(flow, /freiwillige Entwicklungsfragen offen/);
  // Der Abschluss erscheint erst, wenn der gewaehlte Ablauf zu Ende ist.
  assert.match(flow, /profileDone && openInFlow === 0 &&/);
  assert.match(flow, /openInFlow > 0 && \(!profileDone \|\| continuing\)/);
});

test("Migrationsreihenfolge: Workbook-Migration bereits remote, drei DB-first-Migrationen danach", () => {
  // 20261117120000 ist remote angewendet (Release-Preflight); die Umbenennung aus 11.6C ist rueckgaengig gemacht.
  const files = readdirSync("../supabase/migrations").sort();
  assert.ok(existsSync("../supabase/migrations/20261117120000_retire_active_workbook_writes.sql"));
  assert.equal(files.filter(file => file.includes("retire_active_workbook_writes")).length, 1);
  // Phase 11.7B: danach die Teamfreigabe-Migration. Phase 12C.0/0b: Einladungsannahme nur nach Entscheidung.
  const pending = ["20261118120000_workstyle_team_mutual_readiness.sql", "20261118130000_workstyle_product_core_completion.sql", "20261118140000_workstyle_research_wave1.sql", "20261119120000_team_shares_and_leave.sql", "20261119130000_team_share_scope_corrections.sql", "20261120120000_invitation_acceptance_by_decision.sql", "20261120130000_advisor_invite_consent.sql", "20261121120000_advisor_access_integrity.sql", "20261122120000_team_org_lifecycle.sql", "20261123120000_access_state_recovery.sql", "20261124120000_research_retention_received_at.sql", "20261125120000_events_non_draft_requires_ends_at.sql", "20261128120000_capability_matching_permission.sql", "20261128130000_disclosed_capability_viewer_access.sql", "20261129120000_matching_idf_snapshots.sql", "20261130120000_find_access_integrity.sql", "20261201120000_discovery_capability_blocking.sql", "20261202120000_connect_capability_blocking.sql", "20261203120000_find_matching_pool.sql", "20261204120000_find_ranking_metrics.sql", "20261205120000_strength_interview.sql", "20261205130000_venture_tradeoffs_instrument.sql", "20261206120000_venture_tradeoffs_team_share.sql", "20261207120000_assessment_share_instruments.sql", "20261208120000_strength_themes.sql", "20261209120000_rename_founder_team.sql", "20261210120000_founder_team_description.sql", "20261211120000_linkedin_contacts_only.sql", "20261212120000_person_interests.sql", "20261213120000_purge_stale_operational_rows.sql", "20261214120000_setup_confirmations_follow_roster.sql", "20261215120000_workstyle_readiness_hides_who_answered.sql", "20261216120000_find_commitment_filter.sql", "20261217120000_find_location_city_match.sql", "20261218120000_connect_highlight_placements.sql", "20261219120000_connect_highlight_consent.sql", "20261220120000_connect_highlight_prompt.sql", "20261221120000_welcome_letter_seen.sql", "20261222130000_admin_reminders_and_problem_board.sql", "20261223120000_admin_dashboard.sql", "20261224120000_connect_search_text_locations.sql", "20261225120000_welcome_letter_version.sql", "20261226120000_admin_highlight_candidates.sql", "20261227120000_team_strengths_direction_share.sql", "20261228120000_account_export_restricted_tables.sql", "20261229120000_purge_stale_personal_rows.sql", "20261230120000_retract_network_message.sql", "20261231120000_admin_team_check_stats.sql", "20270101120000_founder_setup_investors_and_sale.sql", "20270102120000_relationship_test_projects.sql", "20270103120000_team_check_ins.sql", "20270104120000_team_check_in_reminders.sql", "20270105120000_founder_setup_vision_goals.sql", "20270106120000_purge_stale_team_work_rows.sql", "20270107120000_team_departures.sql", "20270108120000_team_financing_checklist.sql", "20270109120000_team_financing_notes.sql", "20270110120000_financing_alignment.sql", "20270111120000_problem_public_source.sql", "20270111130000_problem_public_source_seed.sql", "20270112120000_problem_in_progress.sql", "20270113120000_connect_suggestions_seen.sql", "20270113130000_mark_connect_suggestions_seen.sql", "20270114120000_find_role_parts.sql", "20270115120000_platform_announcements.sql", "20270115130000_announcement_receipts_export.sql", "20270116120000_highlight_pin.sql", "20270117120000_team_programs.sql", "20270118120000_team_program_milestones.sql", "20270119120000_team_program_updates.sql", "20270120120000_program_update_notifications.sql", "20270121120000_team_program_profile.sql", "20270122120000_export_team_program_data.sql", "20270123120000_team_program_batch_category.sql", "20270124120000_program_invited_notice.sql", "20270125120000_program_access_overview.sql", "20270126120000_program_team_review_request.sql", "20270127120000_team_program_invite_cap.sql", "20270128120000_team_program_codes.sql", "20270129120000_delete_advisor_impulses_with_account.sql", "20270129130000_research_consent_audit_log.sql", "20270130120000_program_page.sql", "20270131120000_program_page_accent.sql", "20270201120000_program_page_gradient.sql", "20270202120000_program_new_teams.sql", "20270203120000_program_solo_teams.sql", "20270204120000_program_branding_for_code.sql", "20270205120000_program_includes_setup.sql", "20270206120000_team_for_invitations.sql", "20270207120000_remove_team_from_program.sql", "20270208120000_program_plan.sql", "20270209120000_program_notes.sql", "20270210120000_program_success.sql", "20270211120000_program_rewards_checkin.sql", "20270212120000_program_success_optional.sql", "20270213120000_org_program_stars.sql", "20270214120000_program_org_data.sql", "20270215120000_program_public_functions_explicit_grants.sql", "20270216120000_program_materials.sql", "20270217120000_program_experts.sql", "20270218120000_program_outcome_counts.sql", "20270219120000_program_event_experts.sql", "20270220120000_program_learning.sql", "20270221120000_advisor_org_invite_valid_check.sql", "20270222120000_learning_audience.sql", "20270223120000_org_features.sql", "20270301120000_workstyle_v4.sql", "20270301121000_workstyle_v4_item_seed.sql", "20270302120000_workstyle_v3_close_starts.sql", "20270303120000_drop_dead_functions.sql", "20270304120000_workstyle_v1_v2_close_starts.sql", "20270305120000_export_check_in_reminders.sql", "20270306120000_capability_no_experience.sql", "20270307120000_program_event_rsvps.sql", "20270308120000_program_report.sql", "20270309120000_test_project_tasks.sql", "20270310120000_advisor_org_member_role.sql", "20270311120000_check_ins_without_success.sql", "20270312120000_org_teamraum.sql", "20270313120000_org_teamraum_pages.sql", "20270314120000_org_funding_requirements.sql", "20270315120000_org_private_notes.sql", "20270316120000_org_task_notices.sql", "20270317120000_notification_quiet_hours.sql", "20270318120000_org_team_chat.sql", "20270319120000_org_social_calendar.sql", "20270320120000_org_task_due.sql", "20270321120000_org_chat_extras.sql", "20270322120000_org_task_assignees.sql", "20270323120000_ecosystem_events.sql", "20270324120000_program_formats_post_templates.sql", "20270325120000_program_event_details.sql", "20270326120000_org_private_tasks.sql", "20270327120000_org_member_cards.sql", "20270328120000_invite_notices.sql", "20270329120000_program_tasks.sql", "20270330120000_program_task_extras_goals.sql", "20270331120000_advisor_nav_prefs.sql", "20270401120000_announcement_display.sql", "20270402120000_founder_nav_prefs.sql", "20270403120000_research_consent_prompt_seen.sql", "20270404120000_product_feedback_panel.sql", "20270405120000_feedback_moments.sql", "20270406120000_security_followups.sql", "20270407120000_program_event_archive.sql", "20270408120000_org_member_cards_org_controlled.sql", "20270409120000_announcement_berlin_days.sql", "20270410120000_org_roles.sql", "20270411120000_content_planning.sql", "20270412120000_ai_checklist.sql", "20270413120000_person_values.sql", "20270414120000_recommendations.sql",
  "20270415120000_content_report_partners.sql",
  "20270416120000_unified_contact_list.sql",
  "20270417120000_connect_doors.sql",
  "20270418120000_connect_introductions.sql",
  "20270419120000_strengths_discover.sql",
  "20270420120000_workstyle_v5.sql",
  "20270420121000_workstyle_v5_item_seed.sql",
  "20270421120000_onboarding_reminders.sql",
  "20270422120000_onboarding_reminders_areas.sql",
  "20270423120000_connect_thanks.sql",
  "20270424120000_connect_thanks_notice.sql",
  "20270425120000_connect_thanks_conversation.sql",
  "20270426120000_connect_thanks_direct.sql",
  "20270427120000_newsletter_consent.sql",
  "20270428120000_newsletter_issues.sql",
  "20270429120000_connect_thanks_mail.sql",
  "20270430120000_connect_profile_bio_optional.sql",
  "20270501120000_admin_events.sql",
  "20270502120000_newsletter_welcome.sql",
  "20270503120000_newsletter_auto_drafts.sql",
  "20270504120000_newsletter_language.sql",
  "20270505120000_blog.sql",
  "20270506120000_blog_categories_seo_attention.sql",
  "20270507120000_newsletter_public.sql",
  "20270508120000_admin_attention_areas.sql",
  "20270509120000_newsletter_public_purge.sql",
  "20270510120000_notification_delivery.sql",
  "20270511120000_consent_log_and_advisor_expiry.sql",
  "20270512120000_person_access_requests_expiry.sql",
  "20270513120000_team_join_one_consent.sql",
  "20270514120000_program_end_and_consent_log.sql",
  "20270515120000_program_end_visible.sql",
  "20270516120000_program_includes_team_report.sql",
  "20270517120000_consent_log_never_blocks.sql",
  "20270518120000_program_access_shows_team_report.sql",
  "20270519120000_person_short_profiles.sql",
  "20270520120000_team_values_share_on_join.sql",
  "20270521120000_decline_invitation.sql",
  "20270522120000_team_review_expiry.sql",
  "20270523120000_program_extension.sql",
  "20270524120000_team_share_backfill.sql",
  "20270525120000_program_views.sql",
  "20270526120000_program_views_tools.sql",
  "20270527120000_program_views_visible.sql",
  "20270528120000_program_staff_meta.sql",
  "20270529120000_my_program_todo.sql",
  "20270530120000_program_views_hardening.sql",
  "20270531120000_emotional_competence_v1.sql",
  "20270531121000_emotional_competence_v1_item_seed.sql",
  "20270601120000_emotional_competence_team.sql",
  "20270602120000_program_join_paths.sql",
  "20270603120000_program_team_link_share.sql",
  "20270604120000_program_flow.sql",
  "20270605120000_program_emotional.sql",
  "20270606120000_program_consent_text_v2.sql",
  "20270607120000_program_flows_named.sql",
  "20270608120000_program_setup_hints.sql",
  "20270609120000_program_staff_news.sql",
  "20270610120000_program_entry_steps.sql",
  "20270611120000_program_invite_recipients_founder_only.sql",
  "20270612120000_team_name_suggestion.sql",
  "20270613120000_advisor_nav_pins.sql",
  "20270614120000_team_name_change_note.sql",
  "20270615120000_advisor_nav_pin_flow.sql",
  "20270616120000_advisor_nav_pages.sql",
  "20270617120000_venture_alignment_beta2.sql",
  "20270618120000_venture_beta2_notice.sql",
  "20270619120000_venture_c05_notice.sql",
  "20270620120000_venture_c06_notice.sql",
  "20270621120000_venture_c12_question.sql",
  "20270622120000_program_notes_board.sql",
  "20270623120000_advisor_nav_pins_per_org.sql",
  "20270624120000_founder_team_invite_links.sql",
  "20270625120000_org_team_nav.sql",
  "20270626120000_invite_links_signup_source.sql",
  "20270627120000_advisor_tiers_admissions.sql",
  "20270628120000_safety_moderation.sql",
  "20270629120000_moderation_attention.sql",
  "20270630120000_expert_profiles_packages.sql",
  "20270701120000_expert_requests_bookings.sql",
  "20270702120000_team_unavailable_members.sql",
  "20270703120000_expert_commission_agreements.sql",
  "20270704120000_legal_texts.sql",
  "20270705120000_legal_texts_privacy.sql",
  "20270706120000_terms_consent.sql",
  "20270707120000_account_export_coverage.sql",
  "20270708120000_expert_profile_story.sql",
  "20270709120000_m2f_offers.sql",
  "20270710120000_m2f_offers_public.sql"];
  assert.deepEqual(files.slice(files.indexOf("20261117120000_retire_active_workbook_writes.sql") + 1), pending);
});
