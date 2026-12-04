"use server";

import { PROGRAM_VIEWS, viewsFromForm } from "@/features/advisor/programViews";
import { parseFlowSettings } from "@/features/advisor/programFlowModel";
import { createHash, randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sendTeamProgramInviteEmail } from "@/lib/email/sendTeamProgramInviteEmail";
import { sendTeamProgramCodeEmail } from "@/lib/email/sendTeamProgramCodeEmail";
import { cleanMailNote } from "@/features/advisor/programMailNote";
import { codeMailUrl, parseRecipientList } from "@/features/advisor/programCodeMailModel";
import { getPublicAppOrigin } from "@/lib/publicAppOrigin";
import { parseAccent } from "@/features/advisor/programAccent";
import { decodePhotoData } from "@/features/connect/connectPhotoData";
import { PROGRAM_LOGO_BUCKET, programStorageClient } from "@/features/advisor/programPageStorage";
import { createClient } from "@/lib/supabase/server";
import { berlinLocalToIso, berlinToIso } from "@/lib/berlinTime";
import { calendarHref } from "@/features/advisor/calendar/calendarModel";
import { getTranslations } from "next-intl/server";

/**
 * Team <-> Programm. Die Regeln stehen in der Datenbank (Migration
 * 20270117120000): wer einladen darf, wer zustimmen muss, wann ein Programm
 * aktiv ist. Hier steht nur, was aufgerufen wird.
 */

const hashOf = (token: string) => createHash("sha256").update(token).digest("hex");

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function requireUser(next: string) {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user?.id) redirect(`/login?next=${encodeURIComponent(next)}`);
  return client;
}

/**
 * Was ein neuer Code oder Teamlink anbietet: der Programmablauf der Organisation, sobald es einen gibt (02.12.2026); sonst wie bisher
 * die Ankreuzliste aus dem Formular.
 */
async function viewsForOrg(client: Awaited<ReturnType<typeof createClient>>, orgId: string, formData: FormData) {
  // Benannte Ablaeufe (02.12.2026): der im Formular gewaehlte Ablauf, sonst der Standard.
  const chosen = String(formData.get("flowId") ?? "");
  const { data } = UUID_RE.test(chosen)
    ? await client.rpc("get_program_flow_steps", { p_flow_id: chosen })
    : await client.rpc("get_program_flow", { p_org_id: orgId });
  const flow = new Set(parseFlowSettings(data).map((step) => step.view));
  return flow.size > 0 ? PROGRAM_VIEWS.filter((view) => flow.has(view)) : viewsFromForm(formData);
}

const orgSettings = (orgId: string, extra = "") =>
  `/advisor/organisation?org=${encodeURIComponent(orgId)}&tab=program${extra}`;
const orgEnrollTab = (orgId: string, extra = "") =>
  `/advisor/organisation?org=${encodeURIComponent(orgId)}&tab=enroll${extra}`;
// Der Programmplan ist seit dem 05.11.2026 der Kalender (/advisor/kalender). Die Aufrufe unten reichen weiter,
// was sie schon kannten: "&open=<id>" oeffnet das Panel des Termins, "#formats" die Formate; Anker fallen weg.
const orgPlanTab = (orgId: string, extra = "") => {
  const [query, anchor = ""] = extra.replace(/^&/, "").split("#");
  const params = new URLSearchParams(query);
  const open = params.get("open");
  if (open) {
    params.delete("open");
    params.set("termin", open);
  }
  if (anchor === "formats") params.set("ansicht", "formate");
  return calendarHref(orgId, Object.fromEntries(params));
};
const orgMaterialsTab = (orgId: string, extra = "") =>
  `/advisor/organisation?org=${encodeURIComponent(orgId)}&tab=materials${extra}`;
const orgLearningTab = (orgId: string, extra = "") =>
  `/advisor/organisation?org=${encodeURIComponent(orgId)}&tab=learning${extra}`;
// Erfolge stehen seit 05.11.2026 unter "Funktionen & Erfolge".
const orgSuccessTab = (orgId: string, extra = "") =>
  `/advisor/organisation?org=${encodeURIComponent(orgId)}&tab=features${extra}#erfolge`;
const orgPageTab = (orgId: string, extra = "") =>
  `/advisor/organisation?org=${encodeURIComponent(orgId)}&tab=page${extra}`;

/**
 * Der Link steht NUR in der Antwort dieses Aufrufs - gespeichert wird nur der
 * Hash. Optional geht er zusaetzlich per Mail an eine Gruenderin oder einen
 * Gruender; seit 03.12.2026 steht die Adresse am Link (program_invite_recipients, mit Loeschregel).
 */
export async function createTeamProgramInviteAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgEnrollTab(orgId));
  const token = randomBytes(24).toString("hex");
  // Programmende ist Pflicht (wie beim Code); ohne gültiges Datum geht nichts an die Datenbank.
  const programEnd = programEndToIso(String(formData.get("programEnd") ?? "").trim());
  if (!programEnd) redirect(orgEnrollTab(orgId, "&programInviteError=end"));
  // Die Ankreuzliste: mindestens ein Bereich, sonst geht nichts an die Datenbank.
  const views = await viewsForOrg(client, orgId, formData);
  if (views.length === 0) redirect(orgEnrollTab(orgId, "&programInviteError=views"));
  const { data: createdInviteId, error } = await client.rpc("create_team_program_invite", {
    p_org_id: orgId,
    p_token_hash: hashOf(token),
    // Teamlink: die Bezeichnung wird der Teamname (hoechstens 60 Zeichen wie jeder Teamname).
    p_label: String(formData.get("label") ?? "").trim().slice(0, 60) || null,
    p_program_ends_at: programEnd,
    p_includes_team_report: views.includes("team_compare"),
    p_views: views,
  });
  // Der gewaehlte Ablauf haengt am Teamlink (ohne Auswahl: Standard).
  const chosenFlow = String(formData.get("flowId") ?? "");
  if (!error && createdInviteId && UUID_RE.test(chosenFlow)) await client.rpc("assign_program_flow", { p_kind: "invite", p_entry_id: createdInviteId, p_flow_id: chosenFlow });
  revalidatePath("/advisor/organisation");
  if (error) redirect(orgEnrollTab(orgId, error.code === "53400" ? "&programInviteError=limit" : error.code === "22023" ? (/program_view/.test(error.message ?? "") ? "&programInviteError=views" : "&programInviteError=end") : "&orgError=org_forbidden"));

  let mailed = "";
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (email) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
      mailed = "&programInviteMail=invalid";
    } else {
      const { data: org } = await client.from("advisor_orgs").select("name").eq("id", orgId).maybeSingle();
      const result = await sendTeamProgramInviteEmail({
        recipientEmail: email,
        orgName: String((org as { name?: string } | null)?.name ?? ""),
        url: `${getPublicAppOrigin()}/programm/einladung/${token}`,
        note: cleanMailNote(formData.get("note")),
      });
      mailed = result.ok ? "&programInviteMail=sent" : "&programInviteMail=failed";
      // Wer eingeladen wurde, steht am Teamlink (Variante B, 03.12.2026).
      if (typeof createdInviteId === "string") {
        await client.rpc("record_program_invite_recipients", { p_kind: "invite", p_entry_id: createdInviteId, p_emails: [email], p_delivered: [result.ok] });
      }
    }
  }
  redirect(orgEnrollTab(orgId, `&programInvite=${token}${mailed}#org-invite-title`));
}

export async function revokeTeamProgramInviteAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgEnrollTab(orgId));
  await client.rpc("revoke_team_program_invite", { p_invite_id: String(formData.get("inviteId") ?? "") });
  revalidatePath("/advisor/organisation");
  redirect(orgEnrollTab(orgId));
}

export async function setTeamProgramContactsAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgSettings(orgId));
  const { error } = await client.rpc("set_team_program_contacts", {
    p_program_id: String(formData.get("programId") ?? ""),
    p_advisor_user_ids: formData.getAll("contact").map(String),
  });
  revalidatePath("/advisor/organisation");
  redirect(orgSettings(orgId, error ? "&orgError=org_failed" : ""));
}

/** Das Team tritt bei: Wer einloest, stimmt fuer sich zu; die anderen folgen unter /programm. */
export async function startTeamProgramAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const client = await requireUser(`/programm/einladung/${token}`);
  const { error } = await client.rpc("start_team_program", {
    p_token_hash: hashOf(token),
    p_team_id: String(formData.get("teamId") ?? ""),
  });
  if (error) redirect(`/programm/einladung/${encodeURIComponent(token)}?fehler=${joinErrorCode(error.message)}`);
  revalidatePath("/programm");
  redirect("/programm?neu=1");
}

/** Wortlaut-Stand von Liste und Hinweis auf der Teamlink-Seite (`consent_events.text_version`). Bei geaendertem Text hochzaehlen. */
const TEAM_LINK_CONSENT_TEXT_VERSION = "team-link-2026-12-02";

/**
 * Teamlink (02.12.2026): die erste Person legt das Team an (Name aus dem Link, sonst der eingegebene), alle weiteren treten
 * genau diesem Team bei. Die Datenbank ergaenzt die Founder-Rolle und haelt die eigene Zustimmung fest.
 */
export async function joinTeamProgramInviteAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const back = `/programm/einladung/${encodeURIComponent(token)}`;
  const client = await requireUser(back);
  const teamName = String(formData.get("teamName") ?? "").trim().slice(0, 60) || null;
  // Derselbe Ja-Schritt wie auf /join (Entscheidung 02.12.2026): die Seite zeigt Liste und Hinweis, der Klick ist das Ja.
  const { error } = await client.rpc("join_team_program_invite", { p_token_hash: hashOf(token), p_team_name: teamName, p_share_text_version: TEAM_LINK_CONSENT_TEXT_VERSION });
  if (error) redirect(`${back}?fehler=${joinErrorCode(error.message)}`);
  revalidatePath("/programm");
  redirect("/programm?neu=1");
}

/** Fehler aus der Datenbank als kurzer Schluessel fuer die Seite; alles Unbekannte bleibt "1" (allgemein). */
function joinErrorCode(message: string | undefined): string {
  const text = message ?? "";
  if (text.includes("team_program_team_full") || text.includes("founder_team_member_limit_reached")) return "voll";
  if (text.includes("team_program_invite_invalid") || text.includes("team_program_code_invalid")) return "ungueltig";
  if (text.includes("team_program_already_in")) return "schon";
  if (text.includes("team_name_too_long")) return "name";
  return "1";
}

export async function consentTeamProgramAction(formData: FormData) {
  const client = await requireUser("/programm");
  await client.rpc("consent_team_program", { p_program_id: String(formData.get("programId") ?? "") });
  revalidatePath("/programm");
  redirect("/programm");
}

export async function endTeamProgramAction(formData: FormData) {
  const client = await requireUser("/programm");
  await client.rpc("end_team_program", { p_program_id: String(formData.get("programId") ?? "") });
  revalidatePath("/programm");
  redirect("/programm");
}

/** Zurueck nur auf die eigenen Programmseiten - kein freies Ziel aus dem Formular. */
const safeReturn = (value: FormDataEntryValue | null) => {
  const text = String(value ?? "");
  // Seit 04.12.2026 auch die Uebersicht des Team-Arbeitsplatzes (Gespraech zum Stand, Verwaltung).
  return text === "/programm" || /^\/advisor\/programm\/[0-9a-f-]{36}(\?tab=(meilensteine|updates|freigaben))?$/.test(text) || /^\/advisor\/teams\/[0-9a-f-]{36}(\?verwaltung=1)?$/.test(text) ? text : "/programm";
};
const toInt = (value: FormDataEntryValue | null) => {
  const text = String(value ?? "").trim();
  return /^\d{1,4}$/.test(text) ? Number(text) : null;
};

export async function saveProgramMilestoneAction(formData: FormData) {
  const back = safeReturn(formData.get("returnTo"));
  const client = await requireUser(back);
  const due = String(formData.get("dueOn") ?? "").trim();
  const target = toInt(formData.get("target"));
  await client.rpc("save_team_program_milestone", {
    p_program_id: String(formData.get("programId") ?? ""),
    p_milestone_id: String(formData.get("milestoneId") ?? "") || null,
    p_title: String(formData.get("title") ?? "").slice(0, 160),
    p_due_on: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
    p_target_count: target && target > 0 ? target : null,
    p_done_count: toInt(formData.get("done")) ?? 0,
  });
  revalidatePath("/programm");
  revalidatePath("/advisor/programm");
  redirect(back);
}

export async function deleteProgramMilestoneAction(formData: FormData) {
  const back = safeReturn(formData.get("returnTo"));
  const client = await requireUser(back);
  await client.rpc("delete_team_program_milestone", {
    p_program_id: String(formData.get("programId") ?? ""),
    p_milestone_id: String(formData.get("milestoneId") ?? ""),
  });
  revalidatePath("/programm");
  revalidatePath("/advisor/programm");
  redirect(back);
}

export async function submitProgramUpdateAction(formData: FormData) {
  const client = await requireUser("/programm");
  const answers = formData
    .getAll("question")
    .map((question, index) => ({
      q: String(question).slice(0, 200),
      a: String(formData.getAll("answer")[index] ?? "").slice(0, 2000),
    }))
    .filter((entry) => entry.q.trim() !== "");
  if (answers.length > 0) {
    await client.rpc("submit_program_update", {
      p_program_id: String(formData.get("programId") ?? ""),
      p_answers: answers,
    });
  }
  revalidatePath("/programm");
  redirect("/programm");
}

export async function setProgramUpdateQuestionsAction(formData: FormData) {
  const back = safeReturn(formData.get("returnTo"));
  const client = await requireUser(back);
  await client.rpc("set_program_update_questions", {
    p_program_id: String(formData.get("programId") ?? ""),
    p_questions: String(formData.get("questions") ?? "")
      .split("\n")
      .map((line) => line.trim().slice(0, 200))
      .filter((line) => line.length > 0)
      .slice(0, 5),
  });
  revalidatePath("/advisor/programm");
  redirect(back);
}

export async function saveProgramProfileAction(formData: FormData) {
  const client = await requireUser("/programm");
  const text = (name: string, max: number) => String(formData.get(name) ?? "").slice(0, max);
  await client.rpc("save_team_program_profile", {
    p_program_id: String(formData.get("programId") ?? ""),
    p_company_name: text("companyName", 120),
    p_founders: text("founders", 300),
    p_address: text("address", 300),
    p_contact_email: text("contactEmail", 200),
    p_contact_phone: text("contactPhone", 50),
  });
  revalidatePath("/programm");
  revalidatePath("/advisor/programm");
  redirect("/programm");
}

/** Die Organisation pflegt ihre Stammdaten zum Team; die Datenbank prueft, wer das darf. */
export async function saveProgramOrgDataAction(formData: FormData) {
  const programId = String(formData.get("programId") ?? "");
  // Die Stammdaten stehen in der Verwaltung der Uebersicht (Umbau 04.12.2026); sie bleibt nach dem Speichern offen.
  const back = `/advisor/teams/${encodeURIComponent(programId)}?verwaltung=1`;
  const client = await requireUser(back);
  const text = (name: string, max: number) => String(formData.get(name) ?? "").slice(0, max);
  const admitted = text("admittedOn", 10);
  await client.rpc("save_team_program_org_data", {
    p_program_id: programId,
    p_company_name: text("companyName", 120),
    p_legal_form: text("legalForm", 60),
    p_address: text("address", 300),
    p_contact_name: text("contactName", 120),
    p_contact_email: text("contactEmail", 200),
    p_contact_phone: text("contactPhone", 50),
    p_website: text("website", 200),
    p_admitted_on: /^\d{4}-\d{2}-\d{2}$/.test(admitted) ? admitted : null,
    p_reference: text("reference", 60),
    p_note: text("note", 1000),
  });
  revalidatePath("/programm");
  revalidatePath("/advisor/programm");
  redirect(back);
}

/** Batch, Kategorie und Alumni setzen Bezugspersonen und Inhaber; die Datenbank prueft das. */
export async function setProgramMetaAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgSettings(orgId));
  await client.rpc("set_team_program_meta", {
    p_program_id: String(formData.get("programId") ?? ""),
    p_batch: String(formData.get("batch") ?? "").slice(0, 60),
    p_category: String(formData.get("category") ?? "").slice(0, 60),
    p_is_alumni: formData.get("alumni") === "yes",
  });
  revalidatePath("/advisor/organisation");
  redirect(orgSettings(orgId));
}

/**
 * Die Organisation entfernt ein Team aus dem Programm. Nur der Inhaber; das Team bekommt einen Hinweis,
 * seine Programmdaten werden geloescht (wie beim Beenden durch das Team). Die Datenbank prueft die Rolle.
 */
export async function removeTeamFromProgramAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgSettings(orgId));
  const { error } = await client.rpc("remove_team_from_program", { p_program_id: String(formData.get("programId") ?? "") });
  revalidatePath("/advisor/organisation");
  redirect(orgSettings(orgId, error ? "&orgError=org_failed" : "&teamRemoved=1"));
}

/**
 * "Team ist vollstaendig": markiert ein Team mit genau einer Person als Ein-Personen-Team.
 * Das Team selbst oder die Organisation (Inhaber, Bezugsperson) setzt es; zuruecknehmen kann nur das Team.
 * Eine Zustimmung ersetzt es nicht - die Datenbank prueft das.
 */
export async function setTeamProgramSoloAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgId ? orgSettings(orgId) : "/programm");
  await client.rpc("set_team_program_solo", {
    p_program_id: String(formData.get("programId") ?? ""),
    p_confirmed: formData.get("confirmed") === "yes",
  });
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(orgId ? orgSettings(orgId) : "/programm");
}

/** Die Anfrage ist keine Freigabe: Das Team entscheidet selbst, die Datenbank legt dieselbe Review-Anfrage an wie bisher. */
export async function requestProgramTeamReviewAction(formData: FormData) {
  const programId = String(formData.get("programId") ?? "");
  const back = `/advisor/teams/${programId}?verwaltung=1`;
  const client = await requireUser(back);
  await client.rpc("request_program_team_review", {
    p_program_id: programId,
    p_note: String(formData.get("note") ?? "").slice(0, 400),
  });
  revalidatePath("/advisor/programm");
  redirect(/^\/advisor\/teams\/[0-9a-f-]{36}\?verwaltung=1$/.test(back) ? back : "/advisor/organisation");
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const normalizeCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

/**
 * Programmende: ein Kalendertag (JJJJ-MM-TT), gilt bis 23:59 Uhr Berliner Zeit. Der Server läuft in UTC, deshalb wird der
 * Versatz der Zeitzone für genau diesen Tag berechnet. Ohne gültige Angabe geht nichts an die Datenbank: das Ende ist Pflicht.
 */
function programEndToIso(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const base = new Date(`${value}T23:59:00Z`);
  if (Number.isNaN(base.getTime())) return null;
  const zone = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Berlin", timeZoneName: "shortOffset" })
    .formatToParts(base)
    .find((part) => part.type === "timeZoneName")?.value;
  const hours = Number(/GMT([+-]\d+)/.exec(zone ?? "")?.[1] ?? "1");
  return new Date(base.getTime() - hours * 3_600_000).toISOString();
}

/** Der Code wird hier erzeugt (ohne verwechselbare Zeichen) und im Klartext gespeichert, damit der Inhaber ihn wieder sehen kann. */
export async function createTeamProgramCodeAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgEnrollTab(orgId));
  const bytes = randomBytes(8);
  const code = Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("");
  const number = (name: string, fallback: number) => {
    const text = String(formData.get(name) ?? "").trim();
    return /^\d{1,3}$/.test(text) ? Number(text) : fallback;
  };
  const programEnd = programEndToIso(String(formData.get("programEnd") ?? "").trim());
  if (!programEnd) redirect(orgEnrollTab(orgId, "&programCodeError=end"));
  const views = await viewsForOrg(client, orgId, formData);
  if (views.length === 0) redirect(orgEnrollTab(orgId, "&programCodeError=views"));
  const { data: createdCodeId, error } = await client.rpc("create_team_program_code", {
    p_org_id: orgId,
    p_code: code,
    p_label: String(formData.get("label") ?? "").trim().slice(0, 120) || null,
    p_max_uses: number("maxUses", 10),
    p_valid_days: number("validDays", 90),
    p_program_ends_at: programEnd,
    p_includes_team_report: views.includes("team_compare"),
    p_views: views,
  });
  // Der gewaehlte Ablauf haengt am Code (ohne Auswahl: Standard).
  const chosenFlow = String(formData.get("flowId") ?? "");
  if (!error && createdCodeId && UUID_RE.test(chosenFlow)) await client.rpc("assign_program_flow", { p_kind: "code", p_entry_id: createdCodeId, p_flow_id: chosenFlow });
  revalidatePath("/advisor/organisation");
  if (error) redirect(orgEnrollTab(orgId, error.code === "53400" ? "&programCodeError=limit" : error.code === "22023" ? (/program_view/.test(error.message ?? "") ? "&programCodeError=views" : "&programCodeError=end") : "&orgError=org_forbidden"));
  // Gleich per Mail verschicken (03.12.2026, optional): der Code ist angelegt, auch wenn der Versand scheitert.
  const recipients = String(formData.get("recipients") ?? "");
  // Zurueck direkt zu den Codes (Anker), der neue Code ist hervorgehoben (03.12.2026).
  const mailPart = recipients.trim() && typeof createdCodeId === "string" ? await mailProgramCode(client, orgId, createdCodeId, code, recipients, cleanMailNote(formData.get("note"))) : "";
  const fresh = typeof createdCodeId === "string" && UUID_RE.test(createdCodeId) ? `&programCodeNew=${createdCodeId}` : "";
  redirect(orgEnrollTab(orgId, `${mailPart}${fresh}#org-codes-title`));
}

/**
 * Den Code an eine oder mehrere Adressen schicken: je Adresse eine eigene Mail, nichts wird gespeichert. Gibt den Zusatz fuer die
 * Rueckkehr-Adresse zurueck (programCodeMail=sent-3 | invalid | toomany | failed | partial-2).
 */
async function mailProgramCode(client: Awaited<ReturnType<typeof createClient>>, orgId: string, codeId: string, code: string, raw: string, note = ""): Promise<string> {
  const list = parseRecipientList(raw);
  if (list.tooMany) return "&programCodeMail=toomany";
  if (list.invalid.length > 0 || list.emails.length === 0) return "&programCodeMail=invalid";
  const { data: org } = await client.from("advisor_orgs").select("name, program_slug, program_page_published").eq("id", orgId).maybeSingle();
  const row = (org ?? {}) as { name?: string; program_slug?: string | null; program_page_published?: boolean };
  const page = { slug: row.program_slug ?? null, published: row.program_page_published === true };
  const url = codeMailUrl(getPublicAppOrigin(), code, page);
  let sent = 0;
  const delivered: boolean[] = [];
  for (const email of list.emails) {
    const result = await sendTeamProgramCodeEmail({ recipientEmail: email, orgName: String(row.name ?? ""), code, url, isProgramPage: page.published && !!page.slug, note });
    delivered.push(result.ok);
    if (result.ok) sent += 1;
  }
  // Wer eingeladen wurde, steht am Code (Variante B, 03.12.2026) - auch nicht zugestellte, damit man sie erneut versuchen kann.
  await client.rpc("record_program_invite_recipients", { p_kind: "code", p_entry_id: codeId, p_emails: list.emails, p_delivered: delivered });
  if (sent === 0) return "&programCodeMail=failed";
  return sent === list.emails.length ? `&programCodeMail=sent-${sent}` : `&programCodeMail=partial-${sent}`;
}

/** Einen bestehenden, aktiven Code nachtraeglich per Mail verschicken. Nur, wer die Codes der Organisation sehen darf. */
export async function sendTeamProgramCodeAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgEnrollTab(orgId));
  const codeId = String(formData.get("codeId") ?? "");
  const { data } = await client.rpc("list_team_program_codes", { p_org_id: orgId });
  const entry = ((data ?? []) as { code_id?: string; code?: string; status?: string }[]).find((row) => row.code_id === codeId);
  if (!entry?.code || entry.status !== "active") redirect(orgEnrollTab(orgId, "&programCodeMail=failed"));
  redirect(orgEnrollTab(orgId, `${await mailProgramCode(client, orgId, codeId, entry.code, String(formData.get("recipients") ?? ""), cleanMailNote(formData.get("note")))}&programCodeNew=${codeId}#org-codes-title`));
}

export async function revokeTeamProgramCodeAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgEnrollTab(orgId));
  await client.rpc("revoke_team_program_code", { p_code_id: String(formData.get("codeId") ?? "") });
  revalidatePath("/advisor/organisation");
  redirect(orgEnrollTab(orgId));
}

/** Vom Feld auf /programm: bringt den eingegebenen Code zur Auswahlseite. */
export async function openTeamProgramCodeAction(formData: FormData) {
  await requireUser("/programm");
  const code = normalizeCode(String(formData.get("code") ?? ""));
  redirect(code.length === 8 ? `/programm/code/${code}` : "/programm?code=invalid");
}

export async function startTeamProgramByCodeAction(formData: FormData) {
  const code = normalizeCode(String(formData.get("code") ?? ""));
  const client = await requireUser(`/programm/code/${code}`);
  const { data, error } = await client.rpc("start_team_program_by_code", {
    p_code: code,
    p_team_id: String(formData.get("teamId") ?? ""),
  });
  if (error) redirect(`/programm/code/${code}?fehler=${joinErrorCode(error.message)}`);
  if (!data) redirect(`/programm/code/${code}?fehler=ungueltig`);
  revalidatePath("/programm");
  redirect("/programm?neu=1");
}

/**
 * Programmcode: legt IMMER ein neues Team mit eigenem Namen an und tritt dem Programm bei (02.12.2026). Die Datenbank
 * ergaenzt die Founder-Rolle (Entscheidung Maria) - vorher scheiterten neue Konten hier an "not_a_founder".
 */
export async function createTeamForProgramCodeAction(formData: FormData) {
  const code = normalizeCode(String(formData.get("code") ?? ""));
  const client = await requireUser(`/programm/code/${code}`);
  const teamName = String(formData.get("teamName") ?? "").trim().slice(0, 60);
  if (!teamName) redirect(`/programm/code/${code}?fehler=name`);
  const { data, error } = await client.rpc("create_team_for_program_code", { p_code: code, p_name: teamName });
  if (error) redirect(`/programm/code/${code}?fehler=${joinErrorCode(error.message)}`);
  if (!data) redirect(`/programm/code/${code}?fehler=ungueltig`);
  revalidatePath("/programm");
  redirect("/programm?neu=1");
}

/**
 * Programmseite speichern: Kurzname, Willkommenstext, Haken "veroeffentlichen" und
 * optional ein neues Logo (als Bild-Daten aus dem Formular). Wer die
 * Organisation fuehrt, prueft die Datenbank; das Logo wird erst nach dieser
 * Pruefung hochgeladen.
 */
/**
 * Speichern mit festem Status (03.12.2026): "Speichern und veröffentlichen" bzw. "Als Entwurf speichern" statt eines kleinen Hakens.
 * Der Status ist an die Funktion gebunden (bind), weil der Name/Wert eines formAction-Knopfs verloren gehen kann.
 */
export async function saveProgramPageWithStatusAction(publish: boolean, formData: FormData) {
  formData.set("published", publish ? "yes" : "no");
  return saveProgramPageAction(formData);
}

export async function saveProgramPageAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgPageTab(orgId));
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  const { error } = await client.rpc("set_org_program_page", {
    p_org_id: orgId,
    p_slug: slug,
    p_published: formData.get("published") === "yes",
    p_welcome: String(formData.get("welcome") ?? "").slice(0, 600),
    p_accent: parseAccent(String(formData.get("accent") ?? "")),
    p_accent_b: parseAccent(String(formData.get("accentB") ?? "")),
  });
  if (error) {
    const code = error.code === "23505" ? "slug_taken" : error.code === "22023" || error.code === "23514" ? "slug_invalid" : "failed";
    redirect(orgPageTab(orgId, `&pageError=${code}`));
  }

  const removeLogo = formData.get("removeLogo") === "yes";
  const logoData = String(formData.get("logo_image_data") ?? "");
  const storage = programStorageClient();
  if (storage && (removeLogo || logoData)) {
    let newPath: string | null = null;
    if (logoData) {
      const decoded = decodePhotoData(logoData);
      if (!decoded) redirect(orgPageTab(orgId, "&pageError=logo"));
      const extension = decoded.mimeType === "image/png" ? "png" : decoded.mimeType === "image/webp" ? "webp" : "jpg";
      newPath = `${orgId}/logo-${randomBytes(8).toString("hex")}.${extension}`;
      const { error: uploadError } = await storage.storage
        .from(PROGRAM_LOGO_BUCKET)
        .upload(newPath, decoded.buffer, { contentType: decoded.mimeType, upsert: false });
      if (uploadError) redirect(orgPageTab(orgId, "&pageError=logo"));
    }
    const { data: oldPath, error: logoError } = await client.rpc("set_org_program_logo", { p_org_id: orgId, p_logo_path: newPath });
    if (logoError) {
      if (newPath) await storage.storage.from(PROGRAM_LOGO_BUCKET).remove([newPath]);
      redirect(orgPageTab(orgId, "&pageError=logo"));
    }
    if (typeof oldPath === "string" && oldPath !== newPath) await storage.storage.from(PROGRAM_LOGO_BUCKET).remove([oldPath]);
  }
  revalidatePath("/advisor/organisation");
  if (slug) revalidatePath(`/p/${slug}`);
  redirect(orgPageTab(orgId, "&pageSaved=1"));
}

/** Von der oeffentlichen Seite: bringt den eingegebenen Code in den bekannten Beitrittsweg. */
export async function enterProgramCodeFromPageAction(formData: FormData) {
  const slug = String(formData.get("slug") ?? "").replace(/[^a-z0-9-]/g, "").slice(0, 40);
  const code = normalizeCode(String(formData.get("code") ?? ""));
  if (code.length !== 8) redirect(`/p/${slug}?code=invalid`);
  redirect(`/programm/code/${code}`);
}

/** "Event-Orga": eine Checkliste im Teamraum, verknuepft mit dem Termin, faellig drei Tage davor. */
async function createOrgaChecklist(client: Awaited<ReturnType<typeof createClient>>, orgId: string, eventId: string, title: string, day: string) {
  const t = await getTranslations("advisor.teamProgram.event");
  const due = berlinToIso(day, "00:00") ? new Date(Date.parse(`${day}T00:00:00Z`) - 3 * 86_400_000).toISOString().slice(0, 10) : null;
  return client.rpc("save_org_task", {
    p_task_id: null,
    p_org_id: orgId,
    p_title: t("orgaTaskTitle", { title }).slice(0, 200),
    p_details: null,
    p_status: "open",
    p_due_on: due,
    p_program_id: null,
    p_event_id: eventId,
    p_checklist: t("orgaTaskChecklist").split(" | ").map((text) => ({ text, done: false })),
    p_assignee_user_ids: [],
  });
}

/** Aus dem Panel eines Termins: die Orga-Checkliste nachtraeglich anlegen (nur wenn es noch keine Aufgabe zum Termin gibt). */
export async function createEventChecklistAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const eventId = String(formData.get("eventId") ?? "");
  const client = await requireUser(orgPlanTab(orgId));
  const title = String(formData.get("title") ?? "").slice(0, 160);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(formData.get("day") ?? "")) ? String(formData.get("day")) : "";
  const { count } = await client.from("advisor_org_tasks").select("id", { count: "exact", head: true }).eq("org_id", orgId).eq("event_id", eventId);
  const failed = UUID_RE.test(eventId) && day && !count ? Boolean((await createOrgaChecklist(client, orgId, eventId, title, day)).error) : false;
  revalidatePath("/advisor/teamraum", "layout");
  redirect(orgPlanTab(orgId, `&open=${encodeURIComponent(eventId)}&reiter=aufgaben${failed ? "&planError=1" : ""}`));
}

/** Programmplan: Veranstaltung anlegen oder aendern. Nur der Inhaber; die Datenbank prueft das. */
export async function saveProgramEventAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgPlanTab(orgId));
  // Deutsche Zeit, nicht die des Servers (Vercel laeuft in UTC). Ende am selben Tag.
  const day = String(formData.get("day") ?? "");
  const startTime = String(formData.get("startTime") ?? "") || "00:00";
  const endTime = String(formData.get("endTime") ?? "");
  const startsAt = formData.has("day") ? berlinToIso(day, startTime) : berlinLocalToIso(String(formData.get("startsAt") ?? ""));
  const endsAt = formData.has("day") && endTime ? berlinToIso(day, endTime) : null;
  // Bei einem Fehler bleibt das Panel offen: mit dem Termin, den man gerade aendert, sonst als neuer.
  const reopen = formData.get("eventId") ? `&bearbeiten=${encodeURIComponent(String(formData.get("eventId")))}` : "&neu=termin";
  if (!startsAt) redirect(orgPlanTab(orgId, `&planError=invalid${reopen}`));
  const pick = <T extends string>(value: FormDataEntryValue | null, allowed: readonly T[], fallback: T): T => (allowed.includes(String(value) as T) ? (String(value) as T) : fallback);
  const audience = pick(formData.get("audience"), ["all", "selected", "internal"] as const, "all");
  const eventId = String(formData.get("eventId") ?? "") || null;
  const title = String(formData.get("title") ?? "").slice(0, 160);
  const makePublic = formData.has("makePublic") ? formData.get("makePublic") === "yes" : null;
  const { data: savedId, error } = await client.rpc("save_program_event", {
    p_org_id: orgId,
    p_event_id: eventId,
    p_title: title,
    p_kind: "education",
    p_starts_at: startsAt,
    p_location: String(formData.get("location") ?? "").slice(0, 200),
    p_notes: String(formData.get("notes") ?? "").slice(0, 2000),
    p_todos: String(formData.get("todos") ?? "").slice(0, 2000),
    p_format_id: UUID_RE.test(String(formData.get("formatId") ?? "")) ? String(formData.get("formatId")) : null,
    p_ends_at: endsAt && endsAt >= (startsAt as string) ? endsAt : null,
    p_venue: pick(formData.get("venue"), ["onsite", "online", "hybrid"] as const, "onsite"),
    p_audience: audience,
    p_program_ids: audience === "selected" ? formData.getAll("programId").map(String).filter((value) => UUID_RE.test(value)) : null,
    p_mandatory: formData.get("mandatory") === "yes",
    p_host: pick(formData.get("host"), ["us", "partner"] as const, "us"),
    p_internal_note: String(formData.get("internalNote") ?? "").slice(0, 2000),
    p_make_public: makePublic,
    p_public_url: String(formData.get("publicUrl") ?? "").trim().slice(0, 500) || null,
  });
  if (error) {
    const reason = /audience_invalid/.test(error.message) ? "audience" : /public_url_required|url/.test(error.message) ? "publicUrl" : "failed";
    redirect(orgPlanTab(orgId, `&planError=${reason}${reopen}`));
  }
  // Aufgaben dazu (nur beim Anlegen): eine Checkliste "Event-Orga" im Teamraum, verknuepft mit dem Termin.
  if (!eventId && formData.get("orgaTask") === "yes" && typeof savedId === "string") await createOrgaChecklist(client, orgId, savedId, title, day);
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  revalidatePath("/advisor/teamraum", "layout");
  // Danach steht der Termin im Kalender offen - mit seinem Monat und, wenn er neu ist, bei den Posts.
  const openId = typeof savedId === "string" ? savedId : eventId;
  redirect(orgPlanTab(orgId, `&planSaved=1&monat=${day.slice(0, 7)}${openId ? `&open=${encodeURIComponent(openId)}` : ""}`));
}

/**
 * Mehrere Veranstaltungen auf einmal (Sammel-Eintrag im Programmplan, 05.11.2026): die Vorschlaege aus Text oder
 * Diktat, von der Person geprueft. Jede geht durch dieselbe Datenbankfunktion wie das einzelne Formular.
 */
export async function createProgramEventsAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgPlanTab(orgId));
  let rows: unknown[] = [];
  try {
    const parsed = JSON.parse(String(formData.get("events") ?? "[]"));
    rows = Array.isArray(parsed) ? parsed.slice(0, 40) : [];
  } catch {
    rows = [];
  }
  let created = 0;
  for (const raw of rows) {
    const row = raw as { title?: unknown; day?: unknown; time?: unknown; location?: unknown; formatId?: unknown; kind?: unknown };
    const startsAt = berlinToIso(String(row.day ?? ""), typeof row.time === "string" && row.time ? row.time : "00:00");
    const title = String(row.title ?? "").trim().slice(0, 160);
    const kind = ["education", "internal", "external"].includes(String(row.kind)) ? String(row.kind) : "education";
    const location = String(row.location ?? "").slice(0, 200);
    if (!startsAt || !title) continue;
    const { error } = await client.rpc("save_program_event", {
      p_org_id: orgId,
      p_event_id: null,
      p_title: title,
      p_kind: kind,
      p_starts_at: startsAt,
      p_location: String(row.location ?? "").slice(0, 200),
      p_notes: "",
      p_todos: "",
      p_format_id: UUID_RE.test(String(row.formatId ?? "")) ? String(row.formatId) : null,
      p_audience: kind === "internal" ? "internal" : "all",
      p_host: kind === "external" ? "partner" : "us",
      p_venue: /^online/i.test(location) ? "online" : "onsite",
    });
    if (!error) created += 1;
  }
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  // Aus "Los geht's": zurueck dorthin - der Schritt ist dann erledigt.
  if (formData.get("back") === "setup") redirect(`/advisor/los-gehts?org=${encodeURIComponent(orgId)}${created > 0 ? "" : "&schritt=plan"}`);
  redirect(orgPlanTab(orgId, created > 0 ? `&planCreated=${created}#plan-social` : "&planError=failed"));
}

/** Formate (Masterclass, Fireside Chat ...): anlegen und loeschen - nur die Inhaberin. Rueckweg: Plan oder Einrichten. */
const formatsBack = (orgId: string, formData: FormData, extra = "") =>
  formData.get("back") === "setup"
    ? `/advisor/los-gehts?org=${encodeURIComponent(orgId)}&schritt=plan`
    : formData.get("back") === "features"
      ? `/advisor/organisation?org=${encodeURIComponent(orgId)}&tab=features${extra}#formats`
      : orgPlanTab(orgId, `${extra}#formats`);

export async function saveEventFormatAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgPlanTab(orgId));
  const { error } = await client.rpc("save_program_event_format", { p_org_id: orgId, p_label: String(formData.get("label") ?? "").slice(0, 60) });
  revalidatePath("/advisor/organisation");
  redirect(formatsBack(orgId, formData, error ? "&formatError=1" : ""));
}

export async function deleteEventFormatAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgPlanTab(orgId));
  await client.rpc("delete_program_event_format", { p_format_id: String(formData.get("formatId") ?? "") });
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(formatsBack(orgId, formData));
}

/**
 * Einen Termin aus dem Plan nehmen (archivieren, 20270407120000) - nicht loeschen: Teilnahme und Zusagen bleiben, und die
 * Auswertungen zaehlen ihn weiter. Nur die Inhaberin; die Datenbank prueft das.
 */
export async function archiveProgramEventAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgPlanTab(orgId));
  const { error } = await client.rpc("archive_program_event", { p_event_id: String(formData.get("eventId") ?? "") });
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(orgPlanTab(orgId, error ? "&planError=1" : "&eventArchived=1&ansicht=plan"));
}

export async function restoreProgramEventAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgPlanTab(orgId));
  const { error } = await client.rpc("restore_program_event", { p_event_id: String(formData.get("eventId") ?? "") });
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(orgPlanTab(orgId, error ? "&planError=1" : "&eventRestored=1&ansicht=plan"));
}

/** Lernbereich: Module und Lektionen mit Links. Nur der Inhaber; die Datenbank prueft das und verlangt https. */
const intOrNull = (value: FormDataEntryValue | null, min: number, max: number) => {
  const n = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

export async function saveLearningModuleAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgLearningTab(orgId));
  const { error } = await client.rpc("save_learning_module", {
    p_org_id: orgId,
    p_module_id: String(formData.get("moduleId") ?? "") || null,
    p_title: String(formData.get("title") ?? "").slice(0, 120),
    p_description: String(formData.get("description") ?? "").slice(0, 500),
    p_position: intOrNull(formData.get("position"), 0, 9999),
    // Der Kreis wird getrennt festgelegt (setModuleAudienceAction); hier bleibt er unveraendert.
    p_published: null,
  });
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(orgLearningTab(orgId, error ? "&learningError=failed#learning-title" : "#learning-title"));
}

/** Fuer wen ein Modul sichtbar ist: alle Teams, einzelne Teams, einzelne Personen. Die Datenbank prueft jede Person und jedes Team. */
export async function setModuleAudienceAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgLearningTab(orgId));
  const ids = (name: string) => formData.getAll(name).map(String).filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  const { error } = await client.rpc("set_module_audience", {
    p_module_id: String(formData.get("moduleId") ?? ""),
    p_all_programs: formData.get("allPrograms") === "on",
    p_program_ids: ids("programId"),
    p_person_ids: ids("personId"),
  });
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(orgLearningTab(orgId, error ? "&learningError=audience#learning-title" : "#learning-title"));
}

export async function deleteLearningModuleAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgLearningTab(orgId));
  await client.rpc("delete_learning_module", { p_module_id: String(formData.get("moduleId") ?? "") });
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(orgLearningTab(orgId, "#learning-title"));
}

export async function saveLearningLessonAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgLearningTab(orgId));
  const url = String(formData.get("url") ?? "").trim().slice(0, 500);
  if (!/^https:\/\/\S+$/i.test(url)) redirect(orgLearningTab(orgId, "&learningError=invalid#learning-title"));
  const { error } = await client.rpc("save_learning_lesson", {
    p_module_id: String(formData.get("moduleId") ?? ""),
    p_lesson_id: String(formData.get("lessonId") ?? "") || null,
    p_title: String(formData.get("title") ?? "").slice(0, 160),
    p_note: String(formData.get("note") ?? "").slice(0, 500),
    p_url: url,
    p_minutes: intOrNull(formData.get("minutes"), 1, 600),
    p_speaker: String(formData.get("speaker") ?? "").slice(0, 120),
    p_position: intOrNull(formData.get("position"), 0, 9999),
  });
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(orgLearningTab(orgId, error ? "&learningError=failed#learning-title" : "#learning-title"));
}

export async function deleteLearningLessonAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgLearningTab(orgId));
  await client.rpc("delete_learning_lesson", { p_lesson_id: String(formData.get("lessonId") ?? "") });
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(orgLearningTab(orgId, "#learning-title"));
}

/** Links zu den Programmunterlagen: nur der Inhaber; die Datenbank prueft das und verlangt https. */
export async function saveProgramMaterialAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgMaterialsTab(orgId));
  const url = String(formData.get("url") ?? "").trim().slice(0, 500);
  if (!/^https:\/\/\S+$/i.test(url)) redirect(orgMaterialsTab(orgId, "&materialError=invalid#materials-title"));
  const { error } = await client.rpc("save_program_material", {
    p_org_id: orgId,
    p_material_id: String(formData.get("materialId") ?? "") || null,
    p_title: String(formData.get("title") ?? "").slice(0, 160),
    p_url: url,
    p_note: String(formData.get("note") ?? "").slice(0, 300),
  });
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(orgMaterialsTab(orgId, error ? "&materialError=failed#materials-title" : "#materials-title"));
}

export async function deleteProgramMaterialAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgMaterialsTab(orgId));
  await client.rpc("delete_program_material", { p_material_id: String(formData.get("materialId") ?? "") });
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(orgMaterialsTab(orgId, "#materials-title"));
}

/** Ohne Schema wird https:// vorangestellt; alles andere als https lehnt die Datenbank ab. */
const withHttps = (value: string, max: number) => {
  const text = value.trim().slice(0, max);
  return text && !/^[a-z][a-z0-9+.-]*:/i.test(text) ? `https://${text}` : text;
};

/** Teilnahme eintragen (Inhaber oder Bezugsperson des Teams); leer nimmt den Eintrag zurueck. */
export async function setProgramAttendanceAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgPlanTab(orgId));
  const status = String(formData.get("status") ?? "");
  await client.rpc("set_program_attendance", {
    p_event_id: String(formData.get("eventId") ?? ""),
    p_program_id: String(formData.get("programId") ?? ""),
    p_status: ["present", "absent", "excused"].includes(status) ? status : null,
  });
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(orgPlanTab(orgId, `&open=${encodeURIComponent(String(formData.get("eventId") ?? ""))}&reiter=teilnahme`));
}

/**
 * Zusage zu einer Veranstaltung (Team-Mitglied, vor Beginn). `whole=1` traegt sie fuer alle ein,
 * die noch nicht selbst geantwortet haben; leer nimmt die eigene zurueck.
 */
export async function setProgramEventRsvpAction(formData: FormData) {
  const client = await requireUser("/programm");
  const eventId = String(formData.get("eventId") ?? "");
  const response = String(formData.get("response") ?? "");
  await client.rpc("set_program_event_rsvp", {
    p_event_id: eventId,
    p_program_id: String(formData.get("programId") ?? ""),
    p_response: response === "yes" || response === "no" ? response : null,
    p_whole_team: formData.get("whole") === "1",
  });
  revalidatePath("/programm");
  revalidatePath("/advisor/organisation");
  redirect(`/programm#event-${encodeURIComponent(eventId)}`);
}

/** Zurueck nur auf die eigenen Seiten: /programm oder das Erfolge-Tab des Teams. */
const outcomeReturn = (value: FormDataEntryValue | null) => {
  const text = String(value ?? "");
  return text === "/programm" || /^\/advisor\/programm\/[0-9a-f-]{36}\?tab=erfolge$/.test(text) ? text : "/programm";
};

/** Ein Ergebnis eintragen: das Team meldet, Inhaber und Bezugspersonen tragen direkt bestaetigt ein. */
export async function reportProgramOutcomeAction(formData: FormData) {
  const back = outcomeReturn(formData.get("returnTo"));
  const client = await requireUser(back);
  const date = String(formData.get("achievedOn") ?? "");
  await client.rpc("report_program_outcome", {
    p_program_id: String(formData.get("programId") ?? ""),
    p_catalog_id: String(formData.get("catalogId") ?? ""),
    p_achieved_on: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : new Date().toISOString().slice(0, 10),
    p_note: String(formData.get("note") ?? "").slice(0, 500),
  });
  revalidatePath("/programm");
  revalidatePath("/advisor/programm");
  redirect(back);
}

export async function confirmProgramOutcomeAction(formData: FormData) {
  const back = outcomeReturn(formData.get("returnTo"));
  const client = await requireUser(back);
  await client.rpc("confirm_program_outcome", { p_outcome_id: String(formData.get("outcomeId") ?? "") });
  revalidatePath("/programm");
  revalidatePath("/advisor/programm");
  redirect(back);
}

export async function removeProgramOutcomeAction(formData: FormData) {
  const back = outcomeReturn(formData.get("returnTo"));
  const client = await requireUser(back);
  await client.rpc("remove_program_outcome", { p_outcome_id: String(formData.get("outcomeId") ?? "") });
  revalidatePath("/programm");
  revalidatePath("/advisor/programm");
  redirect(back);
}

/** Katalog der Organisation: Punkt ergaenzen, Sterne aendern, ein- oder ausschalten. Nur der Inhaber. */
export async function saveOutcomeCatalogItemAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgSuccessTab(orgId));
  const catalogId = String(formData.get("catalogId") ?? "");
  const { error } = await client.rpc("save_outcome_catalog_item", {
    p_org_id: orgId,
    p_catalog_id: catalogId || null,
    p_title: String(formData.get("title") ?? "").slice(0, 120),
    p_stars: Number(formData.get("stars") ?? 1) || 1,
    p_active: formData.has("activeFlag") ? formData.get("active") === "yes" : formData.get("active") !== "no",
  });
  revalidatePath("/advisor/organisation");
  redirect(orgSuccessTab(orgId, error ? "&successError=1" : ""));
}

/** Belohnung der Organisation anlegen oder aendern. Nur der Inhaber. */
export async function saveRewardAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgSuccessTab(orgId));
  const rewardId = String(formData.get("rewardId") ?? "");
  const { error } = await client.rpc("save_reward", {
    p_org_id: orgId,
    p_reward_id: rewardId || null,
    p_stars: Math.min(200, Math.max(1, Number(formData.get("stars") ?? 1) || 1)),
    p_title: String(formData.get("title") ?? "").slice(0, 120),
    p_description: String(formData.get("description") ?? "").slice(0, 500),
    p_active: formData.has("activeFlag") ? formData.get("active") === "yes" : true,
  });
  revalidatePath("/advisor/organisation");
  revalidatePath("/programm");
  redirect(orgSuccessTab(orgId, error ? "&successError=1" : ""));
}

export async function setRewardRedeemedAction(formData: FormData) {
  const back = outcomeReturn(formData.get("returnTo"));
  const client = await requireUser(back);
  await client.rpc("set_reward_redeemed", {
    p_program_id: String(formData.get("programId") ?? ""),
    p_reward_id: String(formData.get("rewardId") ?? ""),
    p_redeemed: formData.get("redeemed") === "yes",
  });
  revalidatePath("/programm");
  revalidatePath("/advisor/programm");
  redirect(back);
}

/** Der eigene Satz zu einem Erfolg - jede Seite schreibt nur ihren; leer loescht ihn. */
export async function saveOutcomeCommentAction(formData: FormData) {
  const back = outcomeReturn(formData.get("returnTo"));
  const client = await requireUser(back);
  await client.rpc("save_outcome_comment", {
    p_outcome_id: String(formData.get("outcomeId") ?? ""),
    p_body: String(formData.get("body") ?? "").slice(0, 500),
  });
  revalidatePath("/programm");
  revalidatePath("/advisor/programm");
  redirect(back);
}

/** Ein Gespraech zum Stand festhalten, mit gemeinsamer Zusammenfassung und optional dem naechsten Termin. */
export async function saveCheckInAction(formData: FormData) {
  // Das Gespraech steht im Ueberblick der Team-Seite (ohne ?tab), nicht mehr unter Erfolge.
  const back = safeReturn(formData.get("returnTo"));
  const client = await requireUser(back);
  const date = (value: FormDataEntryValue | null) => (/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? "")) ? String(value) : null);
  await client.rpc("save_check_in", {
    p_program_id: String(formData.get("programId") ?? ""),
    p_held_on: date(formData.get("heldOn")) ?? new Date().toISOString().slice(0, 10),
    p_summary: String(formData.get("summary") ?? "").slice(0, 2000),
    p_next_on: date(formData.get("nextOn")),
  });
  revalidatePath("/programm");
  revalidatePath("/advisor/programm");
  redirect(back);
}

// ---------------------------------------------------------------------------
// Programm verlängern (Migration 20270523120000). Die Regeln stehen in der Datenbank; hier steht nur der Aufruf.
// ---------------------------------------------------------------------------

export async function proposeProgramExtensionAction(formData: FormData) {
  const programId = String(formData.get("programId") ?? "");
  const back = `/advisor/teams/${encodeURIComponent(programId)}`;
  if (!UUID_RE.test(programId)) redirect(back);
  const client = await requireUser(back);
  const endDate = String(formData.get("newEnd") ?? "");
  // Das Datum gilt als Ende des Tages in Berlin; die Datenbank prüft Mindest- und Höchstabstand.
  const newEnd = /^\d{4}-\d{2}-\d{2}$/.test(endDate) ? berlinLocalToIso(`${endDate}T23:59`) : null;
  if (!newEnd) redirect(`${back}?extension=invalid`);
  const { error } = await client.rpc("propose_program_extension", {
    p_program_id: programId,
    p_new_end: newEnd,
    p_note: String(formData.get("note") ?? "").slice(0, 400) || null,
  });
  revalidatePath(back);
  revalidatePath("/programm");
  redirect(`${back}?extension=${error ? (error.code === "22023" ? "invalid" : "failed") : "proposed"}`);
}

export async function withdrawProgramExtensionAction(formData: FormData) {
  const programId = String(formData.get("programId") ?? "");
  const extensionId = String(formData.get("extensionId") ?? "");
  const back = `/advisor/teams/${encodeURIComponent(programId)}`;
  if (!UUID_RE.test(programId) || !UUID_RE.test(extensionId)) redirect(back);
  const client = await requireUser(back);
  await client.rpc("withdraw_program_extension", { p_extension_id: extensionId });
  revalidatePath(back);
  revalidatePath("/programm");
  redirect(`${back}?extension=withdrawn`);
}

export async function decideProgramExtensionAction(formData: FormData) {
  const extensionId = String(formData.get("extensionId") ?? "");
  if (!UUID_RE.test(extensionId)) redirect("/programm");
  const client = await requireUser("/programm");
  await client.rpc("decide_program_extension", { p_extension_id: extensionId, p_approve: formData.get("intent") === "approve" });
  revalidatePath("/programm");
  redirect("/programm");
}

/** Eine eingetragene Adresse loeschen (nur die eigene Organisation, Recht "teams"). */
export async function deleteProgramInviteRecipientAction(formData: FormData) {
  const orgId = String(formData.get("orgId") ?? "");
  const client = await requireUser(orgEnrollTab(orgId));
  const recipientId = String(formData.get("recipientId") ?? "");
  if (UUID_RE.test(recipientId)) await client.rpc("delete_program_invite_recipient", { p_recipient_id: recipientId });
  revalidatePath("/advisor/organisation");
  redirect(orgEnrollTab(orgId, String(formData.get("anchor") ?? "") === "invite" ? "#org-invite-title" : "#org-codes-title"));
}
