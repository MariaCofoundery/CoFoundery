import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { safeReturnPath } from "@/features/moderation/accessGate";
import { TRUST_CONTACT_EMAIL } from "@/features/moderation/myModeration";
import { submitReportAction } from "@/features/moderation/reportActions";
import { parseReportTarget, REPORT_CATEGORIES } from "@/features/moderation/reportTarget";
import { button, CARD, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";
import { getRequestUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const ERRORS = new Set(["unavailable", "limit", "invalid", "error"]);

/**
 * Melden (Etappe 2, Schritt 2). Erreichbar ueber den Link "Melden" an jeder Nachricht, jeder Teamraum-Nachricht und
 * jedem Profil: ein Klick dorthin, ein Grund, abschicken. Die Seite zeigt den gemeldeten Inhalt bewusst nicht noch
 * einmal - niemand soll ihn ein zweites Mal lesen muessen. Notrufnummern und Vertrauensperson stehen immer dabei.
 */
export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ art?: string; id?: string; zurueck?: string; gemeldet?: string; fehler?: string }>;
}) {
  const query = await searchParams;
  const {
    data: { user },
  } = await getRequestUser();
  const back = safeReturnPath(query.zurueck);
  if (!user) {
    redirect(buildLoginRedirectPath("/melden", { art: query.art, id: query.id, zurueck: back ?? undefined }));
  }

  const [t, tSafety] = await Promise.all([getTranslations("moderation.safety.report"), getTranslations("moderation.safety")]);
  const target = parseReportTarget(query.art, query.id);
  const error = query.fehler && ERRORS.has(query.fehler) ? query.fehler : null;
  const done = query.gemeldet === "1" && target !== null;

  const emergency = (
    <section aria-labelledby="report-emergency" className={`mt-8 ${CARD}`}>
      <h2 id="report-emergency" className="text-heading font-semibold text-ink">
        {t("emergencyTitle")}
      </h2>
      <p className="mt-2 text-body text-ink-soft">{t("emergencyText")}</p>
      <ul className="mt-3 grid gap-2 text-body text-ink">
        <li>
          <a href="tel:110" className="font-semibold underline-offset-4 hover:underline">
            {t("emergency110")}
          </a>
        </li>
        <li>
          <a href="tel:116016" className="font-semibold underline-offset-4 hover:underline">
            {t("emergencyHilfetelefon")}
          </a>
        </li>
        <li>
          <a href="tel:08001110111" className="font-semibold underline-offset-4 hover:underline">
            {t("emergencySeelsorge")}
          </a>
        </li>
      </ul>
      <p className="mt-4 text-small text-muted">{tSafety("trust", { email: TRUST_CONTACT_EMAIL })}</p>
    </section>
  );

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-10">
      {done ? (
        <>
          <h1 className="text-display font-bold text-ink">{t("doneTitle")}</h1>
          <p className="mt-3 text-lead text-ink-soft">{t("doneText")}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {back ? (
              <Link href={back} className={button("primary")}>
                {t("back")}
              </Link>
            ) : null}
            <Link href="/moderation" className={button("secondary")}>
              {t("toMine")}
            </Link>
          </div>
        </>
      ) : (
        <>
          <h1 className="text-display font-bold text-ink">{t("title")}</h1>
          <p className="mt-2 text-lead text-ink-soft">{t("intro")}</p>

          {!target ? (
            <p role="alert" className={`mt-6 ${notice("alert")}`}>
              {t("missing")}
            </p>
          ) : (
            <form action={submitReportAction} className={`mt-6 grid gap-5 ${CARD}`}>
              <input type="hidden" name="art" value={target.art} />
              <input type="hidden" name="id" value={target.id} />
              {back ? <input type="hidden" name="zurueck" value={back} /> : null}
              <p className="text-body text-ink-soft">{t(`what.${target.kind}`)}</p>
              {error ? (
                <p role="alert" className={notice("alert")}>
                  {t(`errors.${error}`)}
                </p>
              ) : null}
              <fieldset className="grid gap-2">
                <legend className={`${FIELD_LABEL} mb-2`}>{t("reasonLabel")}</legend>
                {REPORT_CATEGORIES.map((category) => (
                  <label key={category} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-control border border-line px-3 py-2.5 has-[:checked]:border-action">
                    <input type="radio" name="category" value={category} required className="mt-1" />
                    <span className="text-body text-ink">
                      {t(`reasons.${category}`)}
                      {category === "threat" ? <span className="block text-small text-muted">{t("threatHint")}</span> : null}
                    </span>
                  </label>
                ))}
              </fieldset>
              <label className="grid gap-1.5">
                <span className={FIELD_LABEL}>{t("commentLabel")}</span>
                <textarea name="comment" maxLength={1000} rows={3} className={FIELD} aria-describedby="report-comment-hint" />
                <span id="report-comment-hint" className={FIELD_HINT}>
                  {t("commentHint")}
                </span>
              </label>
              <p className="text-small text-muted">{t("after")}</p>
              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" className={button("primary")}>
                  {t("submit")}
                </button>
                {back ? (
                  <Link href={back} className={button("quiet")}>
                    {t("cancel")}
                  </Link>
                ) : null}
              </div>
            </form>
          )}
        </>
      )}
      {emergency}
    </main>
  );
}
