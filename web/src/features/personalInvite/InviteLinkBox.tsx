"use client";

import { useEffect, useState } from "react";
import { button } from "@/features/ui/design";

/**
 * Das Link-Feld: der Link, Kopieren und (wo der Browser es kann) Teilen. Kein Tracking, keine Weitergabe an Dritte -
 * "Teilen" oeffnet nur das Teilen-Menue des Geraets.
 */
export function InviteLinkBox({
  url,
  display,
  labels,
  copyOnly = false,
}: {
  url: string;
  display: string;
  labels: { copy: string; copied: string; share: string; shareTitle: string; shareText: string; failed: string };
  copyOnly?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setFailed(false);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setFailed(true);
    }
  };

  const share = async () => {
    try {
      await navigator.share({ title: labels.shareTitle, text: labels.shareText, url });
    } catch {
      // Abgebrochen oder nicht moeglich: kein Fehler, die Person kann immer noch kopieren.
    }
  };

  return (
    <div className="rounded-control border border-line bg-page p-3">
      <p className="break-all text-body font-semibold text-ink" data-invite-link>
        {display}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={copy} className={button("primary", "sm")}>
          {copied ? labels.copied : labels.copy}
        </button>
        {canShare && !copyOnly ? (
          <button type="button" onClick={share} className={button("secondary", "sm")}>
            {labels.share}
          </button>
        ) : null}
      </div>
      <p role="status" aria-live="polite" className="mt-2 text-small text-alert empty:hidden">
        {failed ? labels.failed : ""}
      </p>
    </div>
  );
}
