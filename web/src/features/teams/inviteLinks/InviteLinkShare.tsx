"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { whatsAppHref } from "@/features/teams/inviteLinks/inviteLinkModel";

/**
 * Den frischen Einladungslink weitergeben (17.12.2026): Teilen-Menue des Handys (WhatsApp, Signal, Mail ...), WhatsApp direkt und
 * Kopieren. Der Link steht ausgeschrieben da, damit man ihn auch von Hand nehmen kann. Er ist nur hier zu sehen - gespeichert wird er nicht.
 */
export function InviteLinkShare({ url, expiresAt }: { url: string; expiresAt: string }) {
  const t = useTranslations("dashboard.coFounderInviteForm.link");
  const locale = useLocale();
  const [canShare, setCanShare] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function"), []);
  const message = t("message", { url });
  const until = expiresAt ? new Date(expiresAt).toLocaleDateString(locale === "en" ? "en-GB" : "de-DE", { day: "numeric", month: "long" }) : null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text: message });
    } catch {
      // Abgebrochen oder nicht erlaubt: nichts zu tun, Kopieren bleibt.
    }
  };
  const button = "inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500";

  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4" data-invite-link-share>
      <p className="text-sm font-semibold text-emerald-950">{t("readyTitle")}</p>
      <p className="mt-1 text-sm leading-6 text-emerald-950/80">{until ? t("readyText", { date: until }) : t("readyTextNoDate")}</p>
      <label className="mt-3 block">
        <span className="sr-only">{t("fieldLabel")}</span>
        <input readOnly value={url} onFocus={(event) => event.currentTarget.select()} className="min-h-11 w-full rounded-xl border border-emerald-200 bg-white px-3 text-[13.5px] text-slate-800" />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        {canShare ? (
          <button type="button" onClick={share} className={`${button} brand-cta`}>{t("share")}</button>
        ) : null}
        <a href={whatsAppHref(message)} target="_blank" rel="noopener noreferrer" className={`${button} bg-[#1F7A4D] text-white hover:bg-[#135C3B]`}>{t("whatsapp")}</a>
        <button type="button" onClick={copy} className={`${button} border border-slate-300 bg-white text-slate-800 hover:bg-slate-50`}>{copied ? t("copied") : t("copy")}</button>
      </div>
      <span className="sr-only" aria-live="polite">{copied ? t("copied") : ""}</span>
    </div>
  );
}
