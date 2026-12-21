import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AdvisorPageHeader } from "@/features/advisor/AdvisorPageHeader";
import { buildLoginRedirectPath } from "@/features/auth/loginRedirect";
import { PackageDetails } from "@/features/experts/PackageDetails";
import { acceptExpertTermsAction, packageStepAction, savePackageAction } from "@/features/experts/profileActions";
import { getMyExpertProfile, type MyPackage, type PackageVersion } from "@/features/experts/profileData";
import { EXPERT_COMMISSION_PERCENT, EXPERT_TERMS_ITEMS } from "@/features/experts/terms";
import { EXPERT_TOPICS } from "@/features/experts/topics";
import { button, CARD, chip, FIELD, FIELD_HINT, FIELD_LABEL, notice } from "@/features/ui/design";
import { createClient, getRequestUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const OK = new Set(["packageSaved", "packageSubmitted", "packageWithdrawn", "termsAccepted", "packageOffline", "packageOnline", "packageDeleted"]);
const ALERT = new Set(["packageInvalid", "packageInReview", "packageLimit", "packageIncomplete", "termsRequired", "restricted", "notAdmitted", "error"]);
const CHOICE =
  "inline-flex min-h-10 items-center rounded-full border border-line-strong bg-surface px-3.5 text-small font-medium text-ink-soft transition peer-checked:border-action peer-checked:bg-action-soft peer-checked:text-action-ink peer-focus-visible:ring-2 peer-focus-visible:ring-action";

/**
 * Pakete der Fachleute (Etappe 2, Schritt 3): bis zu drei, jede Aenderung eine neue Fassung mit Pruefung durch Maria.
 * Die freigegebene Fassung bleibt sichtbar, bis eine neue freigegeben ist. Vor der ersten Pruefung die Bedingungen fuer
 * Fachleute. Ab Stufe 2 vorbereiten, sichtbar erst ab Stufe 3.
 */
export default async function ExpertPackagesPage({ searchParams }: { searchParams: Promise<{ ergebnis?: string; neu?: string; bearbeiten?: string }> }) {
  const {
    data: { user },
  } = await getRequestUser();
  if (!user) redirect(buildLoginRedirectPath("/advisor/anbieten/pakete"));
  const client = await createClient();
  const [mine, t, locale, query] = await Promise.all([getMyExpertProfile(client), getTranslations("advisor.offer"), getLocale(), searchParams]);
  if (!mine || mine.tier < 2) redirect("/advisor/anbieten");
  const result = query.ergebnis && (OK.has(query.ergebnis) || ALERT.has(query.ergebnis)) ? query.ergebnis : null;
  const canAdd = mine.packages.length < 3;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href="/advisor/anbieten" className="inline-flex min-h-11 items-center text-small font-semibold text-muted underline-offset-4 hover:underline">
        {"← "}
        {t("packages.back")}
      </Link>
      <AdvisorPageHeader title={t("packages.title")} text={t("packages.intro")} />

      {result ? (
        <p role={ALERT.has(result) ? "alert" : "status"} className={`mt-5 ${notice(ALERT.has(result) ? "alert" : "ok")}`}>
          {t(`result.${result}`)}
        </p>
      ) : null}
      {mine.tier < 3 ? <p className={`mt-5 ${notice("neutral")}`}>{t("overview.tier2Packages")}</p> : null}

      {!mine.termsOk ? (
        <section aria-labelledby="terms-title" className={`mt-6 ${CARD}`}>
          <h2 id="terms-title" className="text-heading font-semibold text-ink">
            {t("terms.title")}
          </h2>
          <p className="mt-1 text-body text-muted">{t("terms.intro")}</p>
          <ol className="mt-4 grid list-decimal gap-2.5 pl-5 text-body text-ink-soft">
            {EXPERT_TERMS_ITEMS.map((item) => (
              <li key={item}>{t(`terms.items.${item}`, { percent: EXPERT_COMMISSION_PERCENT })}</li>
            ))}
          </ol>
          <form action={acceptExpertTermsAction} className="mt-5 grid gap-4 border-t border-line pt-5">
            <label className="flex cursor-pointer items-center gap-3 text-body font-semibold text-ink">
              <input type="checkbox" name="agree" value="yes" required className="h-5 w-5 rounded border-line-strong accent-[#6D49E0]" />
              {t("terms.agree")}
            </label>
            <button type="submit" className={button("primary", "md", "w-fit")}>
              {t("terms.submit")}
            </button>
          </form>
        </section>
      ) : null}

      <div className="mt-6 grid gap-5">
        {mine.packages.map((pkg) => (
          <PackageCard key={pkg.id} pkg={pkg} editing={query.bearbeiten === pkg.id} locale={locale} />
        ))}
      </div>

      <div className="mt-6">
        {!canAdd ? (
          <p className="text-small text-muted">{t("packages.limit")}</p>
        ) : query.neu === "1" ? (
          <section aria-labelledby="new-package" className={CARD}>
            <h2 id="new-package" className="text-heading font-semibold text-ink">
              {t("packages.newTitle")}
            </h2>
            <PackageForm version={null} packageId={null} />
          </section>
        ) : (
          <Link href="/advisor/anbieten/pakete?neu=1#new-package" className={button(mine.packages.length === 0 ? "primary" : "secondary")}>
            {t("packages.new")}
          </Link>
        )}
      </div>
    </main>
  );
}

async function PackageCard({ pkg, editing, locale }: { pkg: MyPackage; editing: boolean; locale: string }) {
  const t = await getTranslations("advisor.offer");
  const open = pkg.open;
  const title = open?.title ?? pkg.live?.title ?? "…";
  const step = (kind: "submit" | "withdraw" | "offline" | "online" | "delete") => packageStepAction.bind(null, kind);
  return (
    <article id={`paket-${pkg.id}`} className={`${CARD} min-w-0 scroll-mt-24 [overflow-wrap:anywhere]`}>
      <header className="flex flex-wrap items-center gap-2">
        <h2 className="text-heading font-semibold text-ink">{title}</h2>
        {pkg.live ? <span className={chip("ok")}>{t("packages.states.approved")}</span> : null}
        {open ? <span className={chip(open.state === "returned" ? "alert" : open.state === "review" ? "wait" : "neutral")}>{t(`packages.states.${open.state}`)}</span> : null}
        {pkg.offline ? <span className={chip("neutral")}>{t("packages.offlineChip")}</span> : null}
      </header>

      {open?.state === "returned" && open.reviewNote ? (
        <div className={`mt-4 ${notice("alert")}`}>
          <p className="font-semibold">{t("packages.noteFrom")}</p>
          <p className="mt-1 whitespace-pre-line">{open.reviewNote}</p>
        </div>
      ) : null}

      {pkg.live && !editing ? (
        <details className="mt-4" open={!open}>
          <summary className="cursor-pointer text-small font-semibold text-action-ink">{t("packages.liveTitle")}</summary>
          <div className="mt-3">
            <PackageDetails version={pkg.live} locale={locale} />
          </div>
        </details>
      ) : null}

      {open && !editing ? (
        <div className="mt-4 border-t border-line pt-4">
          {pkg.live ? <p className={`mb-3 ${FIELD_LABEL}`}>{t("packages.openTitle")}</p> : null}
          <PackageDetails version={open} locale={locale} />
        </div>
      ) : null}

      {editing ? <PackageForm version={open ?? pkg.live} packageId={pkg.id} /> : null}

      {!editing ? (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          {open?.state === "review" ? (
            <form action={step("withdraw")}>
              <input type="hidden" name="packageId" value={pkg.id} />
              <button type="submit" className={button("secondary", "sm")}>
                {t("packages.withdraw")}
              </button>
            </form>
          ) : (
            <Link href={`/advisor/anbieten/pakete?bearbeiten=${pkg.id}#paket-${pkg.id}`} className={button("secondary", "sm")}>
              {open ? t("packages.edit") : t("packages.editLive")}
            </Link>
          )}
          {open?.state === "draft" ? (
            <form action={step("submit")}>
              <input type="hidden" name="packageId" value={pkg.id} />
              <button type="submit" className={button("primary", "sm")}>
                {t("packages.submit")}
              </button>
            </form>
          ) : null}
          {pkg.live ? (
            <form action={step(pkg.offline ? "online" : "offline")}>
              <input type="hidden" name="packageId" value={pkg.id} />
              <button type="submit" className={button("quiet", "sm")}>
                {pkg.offline ? t("packages.online") : t("packages.offline")}
              </button>
            </form>
          ) : null}
          <details className="ml-auto">
            <summary className={`${button("quiet", "sm")} cursor-pointer`}>{t("packages.delete")}</summary>
            <form action={step("delete")} className="mt-2 grid gap-2">
              <input type="hidden" name="packageId" value={pkg.id} />
              <p className="text-small text-muted">{t("packages.deleteHint")}</p>
              <button type="submit" className={button("danger", "sm", "w-fit")}>
                {t("packages.delete")}
              </button>
            </form>
          </details>
        </div>
      ) : null}
      {open?.state === "draft" && !editing ? <p className="mt-3 text-small text-muted">{t("packages.submitHint")}</p> : null}
    </article>
  );
}

async function PackageForm({ version, packageId }: { version: PackageVersion | null; packageId: string | null }) {
  const [t, tTopics] = await Promise.all([getTranslations("advisor.offer"), getTranslations("advisor.offer.topics")]);
  const field = (name: "title" | "outcome" | "audience" | "process" | "duration" | "limits", props: { min: number; max: number; rows?: number }) => (
    <label className="grid gap-1.5">
      <span className={FIELD_LABEL}>{t(`packages.fields.${name}`)}</span>
      <span className={FIELD_HINT}>{t(`packages.fields.${name}Hint`)}</span>
      {props.rows ? (
        <textarea name={name} minLength={props.min} maxLength={props.max} rows={props.rows} defaultValue={version?.[name] ?? ""} className={FIELD} />
      ) : (
        <input name={name} minLength={props.min} maxLength={props.max} defaultValue={version?.[name] ?? ""} className={FIELD} />
      )}
    </label>
  );
  return (
    <form action={savePackageAction} className="mt-5 grid gap-5">
      {packageId ? <input type="hidden" name="packageId" value={packageId} /> : null}
      {field("title", { min: 5, max: 80 })}
      {field("outcome", { min: 20, max: 220, rows: 2 })}
      {field("audience", { min: 10, max: 200 })}
      {field("process", { min: 20, max: 700, rows: 4 })}
      <div className="grid gap-5 sm:grid-cols-2">
        {field("duration", { min: 3, max: 80 })}
        <label className="grid gap-1.5">
          <span className={FIELD_LABEL}>{t("packages.fields.price")}</span>
          <span className={FIELD_HINT}>{t("packages.fields.priceHint")}</span>
          <input
            name="price"
            inputMode="numeric"
            pattern="[0-9.]{1,6}"
            defaultValue={version?.priceNetCents ? String(Math.round(version.priceNetCents / 100)) : ""}
            className={FIELD}
          />
        </label>
      </div>
      <fieldset>
        <legend className={FIELD_LABEL}>{t("packages.fields.vat")}</legend>
        <div className="mt-2 grid gap-2">
          {(["plus_vat", "small_business"] as const).map((mode) => (
            <label key={mode} className="flex cursor-pointer items-center gap-2 text-body text-ink">
              <input type="radio" name="vatMode" value={mode} defaultChecked={(version?.vatMode ?? "plus_vat") === mode} />
              {t(`packages.vat.${mode}`)}
            </label>
          ))}
        </div>
      </fieldset>
      {field("limits", { min: 10, max: 400, rows: 2 })}
      <fieldset>
        <legend className={FIELD_LABEL}>{t("packages.fields.topics")}</legend>
        <p className={`mt-1 ${FIELD_HINT}`}>{t("packages.fields.topicsHint")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {EXPERT_TOPICS.map((topic) => (
            <label key={topic} className="cursor-pointer">
              <input type="checkbox" name="topics" value={topic} defaultChecked={version?.topics.includes(topic)} className="peer sr-only" />
              <span className={CHOICE}>{tTopics(topic)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="text-small text-muted">{t("packages.broker")}</p>
      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <button type="submit" className={button("primary")}>
          {t("packages.saveDraft")}
        </button>
        <Link href="/advisor/anbieten/pakete" className={button("quiet")}>
          {t("packages.cancel")}
        </Link>
      </div>
    </form>
  );
}
