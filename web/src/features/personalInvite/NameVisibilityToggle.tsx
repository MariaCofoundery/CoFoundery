"use client";

import { useState, useTransition } from "react";
import { setInviteNameVisibilityAction } from "@/features/personalInvite/inviteLinkActions";

/** Der Schalter "Meinen Namen auf der Einladungsseite zeigen". Speichert sofort; bei einem Fehler springt er zurueck. */
export function NameVisibilityToggle({ showName, label, offHint, failed }: { showName: boolean; label: string; offHint: string; failed: string }) {
  const [checked, setChecked] = useState(showName);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  const change = (next: boolean) => {
    setChecked(next);
    setError(false);
    startTransition(async () => {
      const result = await setInviteNameVisibilityAction(next);
      if (!result.ok) {
        setChecked(!next);
        setError(true);
      }
    });
  };

  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 py-1.5 text-small font-semibold leading-snug text-ink">
        <input
          type="checkbox"
          checked={checked}
          disabled={pending}
          onChange={(event) => change(event.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-action)]"
        />
        <span>
          {label}
          <span className="mt-0.5 block text-small font-normal text-muted">{offHint}</span>
        </span>
      </label>
      {error ? (
        <p role="alert" className="mt-1 text-small text-alert">
          {failed}
        </p>
      ) : null}
    </div>
  );
}
