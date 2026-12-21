import { getTranslations } from "next-intl/server";
import { formatEuro } from "@/features/experts/packageFormat";
import type { PackageVersion } from "@/features/experts/profileData";
import { chip } from "@/features/ui/design";
import { UserText } from "@/features/ui/UserText";

/**
 * Ein Paket mit allen Feldern, ueberall gleich: auf der eigenen Paketseite, im Profil und in der Pruefung im Admin.
 * Keine Sterne, keine Zahlen ueber Menschen. Leere Felder (Entwurf) bleiben weg.
 */
export async function PackageDetails({ version, locale, showBroker = false }: { version: PackageVersion; locale: string; showBroker?: boolean }) {
  const [t, tTopics] = await Promise.all([getTranslations("advisor.offer"), getTranslations("advisor.offer.topics")]);
  const rows: Array<[string, string | null]> = [
    [t("expertProfile.outcome"), version.outcome],
    [t("expertProfile.audience"), version.audience],
    [t("expertProfile.process"), version.process],
    [t("expertProfile.duration"), version.duration],
    [t("expertProfile.limits"), version.limits],
  ];
  return (
    <div className="grid gap-3">
      {version.topics.length ? (
        <ul className="flex flex-wrap gap-2">
          {version.topics.map((topic) => (
            <li key={topic} className={chip("action")}>
              {tTopics(topic)}
            </li>
          ))}
        </ul>
      ) : null}
      <dl className="grid gap-3">
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <dt className="text-small font-semibold text-ink">{label}</dt>
              <dd className="mt-0.5 whitespace-pre-line text-body text-ink-soft">
                <UserText text={value ?? ""} />
              </dd>
            </div>
          ))}
        {version.priceNetCents !== null ? (
          <div>
            <dt className="text-small font-semibold text-ink">{t("expertProfile.price")}</dt>
            <dd className="mt-0.5 text-body text-ink-soft">
              {t("packages.perVat", { price: formatEuro(version.priceNetCents, locale), vat: version.vatMode ? t(`packages.vat.${version.vatMode}`) : "" })}
            </dd>
          </div>
        ) : null}
      </dl>
      {showBroker ? <p className="text-small text-muted">{t("packages.broker")}</p> : null}
    </div>
  );
}
