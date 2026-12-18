"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { button, CARD, chip } from "@/features/ui/design";

/**
 * Phase 12C.1C: Ein unerwarteter Fehler beim Rendern. Keine technischen
 * Details auf der Seite - die stehen im Serverprotokoll (digest).
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("common.access.error");
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <section role="alert" className={`${CARD} sm:p-8`}>
        <span className={`${chip("wait")} mb-3`}>{t("eyebrow")}</span>
        <h1 className="text-title font-bold text-balance text-ink">{t("title")}</h1>
        <p className="mt-3 max-w-2xl text-body text-muted">{t("body")}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={() => reset()} className={button("primary")}>
            {t("retry")}
          </button>
          <Link href="/" className={button("secondary")}>
            {t("home")}
          </Link>
        </div>
      </section>
    </main>
  );
}
