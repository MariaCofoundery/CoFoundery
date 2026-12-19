import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PublicLanguageSwitcher } from "@/features/i18n/PublicLanguageSwitcher";
import { KodexList } from "@/features/kodex/KodexList";
import { EntryFrame } from "@/features/ui/EntryFrame";

/**
 * Der Kodex zum Nachlesen - ohne Anmeldung, verlinkt auf der Einladungsseite und im Einstieg.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("common.kodex");
  return { title: t("metaTitle") };
}

export default async function KodexPage() {
  const t = await getTranslations("common.kodex");
  return (
    <EntryFrame corner={<PublicLanguageSwitcher />}>
      <h1 className="text-title font-bold text-balance text-ink">{t("title")}</h1>
      <p className="mt-3 text-lead text-ink-soft">{t("intro")}</p>
      <div className="mt-7 rounded-card border border-line bg-surface p-5 md:p-6">
        <KodexList />
      </div>
      <p className="mt-5 text-small text-muted">{t("version")}</p>
    </EntryFrame>
  );
}
