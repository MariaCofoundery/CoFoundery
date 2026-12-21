import Link from "next/link";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { adminDecideAdmissionAction, adminSaveAdmissionNoteAction, adminSetAdvisorTierAction } from "@/features/experts/adminActions";
import { isExpertTopic } from "@/features/experts/topics";
import { requirePlatformAdmin } from "@/features/moderation/access";
import { button, CARD, chip, FIELD, FIELD_HINT, FIELD_LABEL, notice, type Tone } from "@/features/ui/design";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type AdmissionRow = {
  id: string;
  user_id: string;
  status: "open" | "later" | "admitted" | "direct_expert" | "declined";
  topics: string[];
  experience: string;
  how_i_work: string;
  link: string | null;
  created_at: string;
  decided_at: string | null;
  decline_reason: "not_yet" | "stance" | null;
  message: string | null;
  retry_after: string | null;
  name: string;
  email: string | null;
  note: string | null;
  note_updated_at: string | null;
  source: string | null;
  inviter_name: string | null;
  tier: number;
  earlier_declines: number;
};

type TierRow = { user_id: string; tier: number; since: string; name: string; pledge_ok: boolean };

const VIEWS = ["open", "decided", "tiers"] as const;
type View = (typeof VIEWS)[number];
const KNOWN_SOURCES = new Set(["invite", "program", "podcast", "newsletter_blog", "event", "search", "social", "other", "skipped"]);
const RESULT_TONE: Record<string, Tone> = {
  saved: "ok",
  decided: "ok",
  later: "ok",
  error: "alert",
  already: "alert",
  notAdvisor: "alert",
  reason: "alert",
  message: "alert",
  tierReason: "alert",
};
const STATUS_TONE: Record<AdmissionRow["status"], Tone> = { open: "action", later: "wait", admitted: "ok", direct_expert: "glow", declined: "neutral" };

/**
 * Aufnahme und Stufen (Etappe 2, Schritt 1). Nur fuer Plattform-Admins (fuer alle anderen gibt es die Seite nicht).
 *
 *   Offen       Steckbriefe mit Herkunft und E-Mail, Notiz zum Gespraech, Entscheidung (Gespraech geplant, aufnehmen,
 *               direkt Fachperson, absagen mit Grund und ein paar Saetzen).
 *   Entschieden die letzten Entscheidungen, neueste zuerst.
 *   Stufen      wer auf Stufe 2 oder 3 ist, nach Namen (keine Rangliste), mit Stufe aendern.
 *
 * Sachlich: keine Markenflaeche, keine Zahlenkacheln. Die Notizen stehen nur hier und werden zwoelf Monate nach der
 * Entscheidung geloescht.
 */
export default async function AdminAdmissionPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const client = await requirePlatformAdmin();
  const params = await searchParams;
  const view: View = (VIEWS as readonly string[]).includes(String(params.ansicht)) ? (params.ansicht as View) : "open";
  const result = typeof params.ergebnis === "string" && RESULT_TONE[params.ergebnis] ? params.ergebnis : null;

  const [t, tOffer, tOrigin, locale, listResult] = await Promise.all([
    getTranslations("admin.admission"),
    getTranslations("advisor.offer"),
    getTranslations("admin.origin"),
    getLocale(),
    view === "tiers" ? client.rpc("admin_advisor_tiers") : client.rpc("admin_advisor_admissions", { p_view: view }),
  ]);
  const failed = Boolean(listResult.error);
  const admissions = view !== "tiers" && !failed ? ((listResult.data ?? []) as AdmissionRow[]) : [];
  const tiers = view === "tiers" && !failed ? ((listResult.data ?? []) as TierRow[]) : [];

  const date = (value: string | null) => {
    if (!value) return "";
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" }).format(parsed);
  };
  const sourceText = (row: AdmissionRow) => {
    if (row.inviter_name) return t("sourceInvite", { name: row.inviter_name });
    if (row.source && KNOWN_SOURCES.has(row.source)) return tOrigin(`sources.${row.source}`);
    return t("sourceNone");
  };
  const topicChips = (topics: string[]) => (
    <ul className="flex flex-wrap gap-1.5">
      {topics.filter(isExpertTopic).map((topic) => (
        <li key={topic} className={chip("neutral")}>
          {tOffer(`topics.${topic}`)}
        </li>
      ))}
    </ul>
  );

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
      <Link href="/admin" className="text-small font-semibold text-action-ink underline-offset-4 hover:underline">
        {"← "}
        {t("back")}
      </Link>
      <h1 className="mt-4 text-display font-bold text-ink">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-lead text-ink-soft">{t("intro")}</p>

      <nav aria-label={t("title")} className="mt-6 inline-flex gap-1 rounded-control border border-line-strong bg-surface p-1">
        {VIEWS.map((key) => (
          <Link
            key={key}
            href={`/admin/aufnahme?ansicht=${key}`}
            aria-current={view === key ? "page" : undefined}
            className={`inline-flex min-h-10 items-center rounded-[8px] px-4 text-small font-semibold ${view === key ? "bg-action text-white" : "text-ink-soft hover:bg-action-soft"}`}
          >
            {t(`tabs.${key}`)}
          </Link>
        ))}
      </nav>

      {result ? (
        <p role={RESULT_TONE[result] === "alert" ? "alert" : "status"} className={`mt-5 ${notice(RESULT_TONE[result])}`}>
          {t(`result.${result}`)}
        </p>
      ) : null}
      {failed ? (
        <p role="alert" className={`mt-5 ${notice("alert")}`}>
          {t("loadFailed")}
        </p>
      ) : null}

      {!failed && view !== "tiers" && admissions.length === 0 ? <p className="mt-6 text-body text-muted">{t(`empty.${view}`)}</p> : null}
      {!failed && view === "tiers" && tiers.length === 0 ? <p className="mt-6 text-body text-muted">{t("empty.tiers")}</p> : null}

      {view === "open" ? (
        <div className="mt-6 grid gap-5">
          {admissions.map((row) => (
            <article key={row.id} id={`a-${row.id}`} className={CARD}>
              <header className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-heading font-semibold text-ink">{row.name || row.email || "–"}</h2>
                  <p className="mt-0.5 text-small text-muted">
                    {t("sentOn", { date: date(row.created_at) })} · {sourceText(row)}
                    {row.earlier_declines > 0 ? ` · ${t("earlierDeclines", { count: row.earlier_declines })}` : ""}
                    {row.tier > 1 ? ` · ${t("tierNow", { tier: row.tier })}` : ""}
                  </p>
                </div>
                <span className={chip(STATUS_TONE[row.status])}>{t(`status.${row.status}`)}</span>
              </header>
              <div className="mt-3">{topicChips(row.topics)}</div>
              <dl className="mt-4 grid gap-4 border-t border-line pt-4 md:grid-cols-2">
                <div>
                  <dt className={FIELD_LABEL}>{t("experience")}</dt>
                  <dd className="mt-1 whitespace-pre-line text-body text-ink-soft">{row.experience}</dd>
                </div>
                <div>
                  <dt className={FIELD_LABEL}>{t("howIWork")}</dt>
                  <dd className="mt-1 whitespace-pre-line text-body text-ink-soft">{row.how_i_work}</dd>
                </div>
                {row.email ? (
                  <div>
                    <dt className={FIELD_LABEL}>{t("email")}</dt>
                    <dd className="mt-1 text-body">
                      <a href={`mailto:${row.email}`} className="text-action-ink underline-offset-4 hover:underline">
                        {row.email}
                      </a>
                    </dd>
                  </div>
                ) : null}
                {row.link ? (
                  <div>
                    <dt className={FIELD_LABEL}>{t("link")}</dt>
                    <dd className="mt-1 break-all text-body">
                      <a href={row.link} target="_blank" rel="noopener noreferrer nofollow" className="text-action-ink underline-offset-4 hover:underline">
                        {row.link}
                      </a>
                    </dd>
                  </div>
                ) : null}
              </dl>

              <form action={adminSaveAdmissionNoteAction} className="mt-5 grid gap-2 border-t border-line pt-4">
                <input type="hidden" name="admissionId" value={row.id} />
                <input type="hidden" name="view" value="open" />
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("note.label")}</span>
                  <span className={FIELD_HINT}>
                    {t("note.hint")}
                    {row.note_updated_at ? ` · ${t("note.updated", { date: date(row.note_updated_at) })}` : ""}
                  </span>
                  <textarea name="note" maxLength={2000} rows={3} defaultValue={row.note ?? ""} className={FIELD} />
                </label>
                <button type="submit" className={button("secondary", "sm", "w-fit")}>
                  {t("note.save")}
                </button>
              </form>

              <form action={adminDecideAdmissionAction} className="mt-5 grid gap-4 border-t border-line pt-4">
                <input type="hidden" name="admissionId" value={row.id} />
                <fieldset className="grid gap-2">
                  <legend className="text-body font-semibold text-ink">{t("decide.title")}</legend>
                  {(["later", "admitted", "direct_expert", "declined"] as const).map((decision) => (
                    <label key={decision} className="flex cursor-pointer items-center gap-2.5 text-body text-ink-soft">
                      <input type="radio" name="decision" value={decision} required className="h-4 w-4 accent-[#6D49E0]" />
                      {t(`decide.${decision}`)}
                    </label>
                  ))}
                </fieldset>
                <fieldset className="grid gap-2">
                  <legend className={FIELD_LABEL}>{t("decide.reasonLabel")}</legend>
                  {(["not_yet", "stance"] as const).map((reason) => (
                    <label key={reason} className="flex cursor-pointer items-center gap-2.5 text-body text-ink-soft">
                      <input type="radio" name="declineReason" value={reason} className="h-4 w-4 accent-[#6D49E0]" />
                      {t(`decide.${reason}`)}
                    </label>
                  ))}
                </fieldset>
                <label className="grid gap-1.5">
                  <span className={FIELD_LABEL}>{t("decide.messageLabel")}</span>
                  <span className={FIELD_HINT}>{t("decide.messageHint")}</span>
                  <textarea name="message" maxLength={1200} rows={3} className={FIELD} />
                </label>
                <div className="flex flex-wrap items-center gap-4">
                  <button type="submit" className={button("primary")}>
                    {t("decide.submit")}
                  </button>
                  <p className="max-w-md text-small text-muted">{t("decide.mailNote")}</p>
                </div>
              </form>
            </article>
          ))}
        </div>
      ) : null}

      {view === "decided" ? (
        <ul className={`mt-6 divide-y divide-line ${admissions.length > 0 ? CARD : "hidden"}`}>
          {admissions.map((row) => (
            <li key={row.id} className="grid gap-2 py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-body font-semibold text-ink">{row.name || row.email || "–"}</p>
                <span className={chip(STATUS_TONE[row.status])}>
                  {t(`status.${row.status}`)}
                  {row.decline_reason ? ` · ${t(`declineReason.${row.decline_reason}`)}` : ""}
                </span>
              </div>
              <p className="text-small text-muted">
                {t("decidedOn", { date: date(row.decided_at) })}
                {row.retry_after ? ` · ${t("retryAfter", { date: date(row.retry_after) })}` : ""}
              </p>
              {topicChips(row.topics)}
              {row.message ? <p className="whitespace-pre-line text-small text-ink-soft">{row.message}</p> : null}
              {row.note ? (
                <p className="whitespace-pre-line border-l-2 border-line-strong pl-3 text-small text-muted">{row.note}</p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {view === "tiers" ? (
        <ul className={`mt-6 divide-y divide-line ${tiers.length > 0 ? CARD : "hidden"}`}>
          {tiers.map((row) => (
            <li key={row.user_id} className="grid gap-3 py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-body font-semibold text-ink">{row.name || "–"}</p>
                  <p className="text-small text-muted">
                    {t(`tiers.tier${row.tier}` as "tiers.tier2")} · {t("tiers.since", { date: date(row.since) })}
                  </p>
                </div>
                <span className={chip(row.pledge_ok ? "ok" : "wait")}>{row.pledge_ok ? t("tiers.pledgeOk") : t("tiers.pledgeMissing")}</span>
              </div>
              <details>
                <summary className="cursor-pointer text-small font-semibold text-action-ink">{t("tiers.changeTitle")}</summary>
                <form action={adminSetAdvisorTierAction} className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto] sm:items-end">
                  <input type="hidden" name="userId" value={row.user_id} />
                  <label className="grid gap-1.5">
                    <span className={FIELD_LABEL}>{t("tiers.tierLabel")}</span>
                    <select name="tier" defaultValue={String(row.tier)} className={FIELD}>
                      <option value="1">{t("tiers.tier1")}</option>
                      <option value="2">{t("tiers.tier2")}</option>
                      <option value="3">{t("tiers.tier3")}</option>
                    </select>
                  </label>
                  <label className="grid gap-1.5">
                    <span className={FIELD_LABEL}>{t("tiers.reasonLabel")}</span>
                    <input name="reason" required minLength={10} maxLength={600} className={FIELD} />
                  </label>
                  <button type="submit" className={button("secondary")}>
                    {t("tiers.submit")}
                  </button>
                </form>
              </details>
            </li>
          ))}
        </ul>
      ) : null}
    </main>
  );
}
