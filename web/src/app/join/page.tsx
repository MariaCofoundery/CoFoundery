import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PublicLanguageSwitcher } from "@/features/i18n/PublicLanguageSwitcher";
import { EntryFrame } from "@/features/ui/EntryFrame";
import JoinClient from "./JoinClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function Page() {
  const t = await getTranslations("invite.join");

  return (
    <EntryFrame corner={<PublicLanguageSwitcher />}>
      <Suspense fallback={<p className="text-body text-muted">{t("fallback")}</p>}>
        <JoinClient />
      </Suspense>
    </EntryFrame>
  );
}
