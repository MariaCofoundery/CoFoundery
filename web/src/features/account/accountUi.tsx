import type { ReactNode } from "react";

import { button, CARD } from "@/features/ui/design";
import { AppIcon, IconTile, type IconName, type IconTone } from "@/features/ui/Icons";

/**
 * Gemeinsame Bausteine fuer „Account & Einstellungen" (Konzeptboard 35): Karten, Knoepfe, Kopfzeile mit Symbol.
 * Eine Stelle fuer das Aussehen - die einzelnen Abschnitte behalten ihre Inhalte und Aktionen.
 */
export const ACCOUNT_CARD = `scroll-mt-24 ${CARD} sm:p-6`;
export const ACCOUNT_PRIMARY = button("primary");
export const ACCOUNT_SECONDARY = button("secondary");
export const ACCOUNT_PILL =
  "inline-flex min-h-11 cursor-pointer items-center rounded-full border border-[#d8d5ea] bg-white px-5 text-sm font-semibold text-[#33325e] transition has-[:checked]:border-action has-[:checked]:bg-action has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#6d49e0]";

export function AccountHead({ icon, tone, title, text }: { icon: IconName; tone: IconTone; title: string; text?: string | null }) {
  return (
    <div className="flex items-start gap-3.5">
      <IconTile name={icon} tone={tone} />
      <div className="min-w-0">
        <h2 className="text-heading font-semibold text-ink">{title}</h2>
        {text ? <p className="mt-1 text-body text-muted">{text}</p> : null}
      </div>
    </div>
  );
}

/** Ein Schalter, der ein Ankreuzfeld bleibt: funktioniert ohne Script, liest sich als Schalter. */
export function SwitchTrack() {
  return (
    <span aria-hidden="true" className="relative inline-block h-[22px] w-[38px] flex-none rounded-full bg-[#d8d5ea] transition-colors peer-checked:bg-[#6d49e0] peer-focus-visible:ring-2 peer-focus-visible:ring-[#6d49e0] peer-focus-visible:ring-offset-2 after:absolute after:left-[3px] after:top-[3px] after:h-4 after:w-4 after:rounded-full after:bg-surface after:transition-all peer-checked:after:left-[19px]" />
  );
}

export function SettingsIcon({ name, className }: { name: IconName; className?: string }) {
  return <AppIcon name={name} className={className} />;
}
export type { ReactNode };
