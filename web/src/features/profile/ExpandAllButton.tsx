"use client";

import { useState } from "react";

/**
 * "Alles aufklappen" fuer die Kartenuebersicht: schaltet alle `details.pc-more` im umgebenden Bereich um.
 * Rein darstellend; ohne JavaScript bleiben die Karten einzeln aufklappbar.
 */
export function ExpandAllButton({ target, openLabel, closeLabel }: { target: string; openLabel: string; closeLabel: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      className="pc-chipbtn"
      aria-pressed={open}
      onClick={() => {
        const next = !open;
        document.querySelectorAll<HTMLDetailsElement>(`${target} details.pc-more`).forEach((details) => {
          details.open = next;
        });
        setOpen(next);
      }}
    >
      {open ? closeLabel : openLabel}
    </button>
  );
}
