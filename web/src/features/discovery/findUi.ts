import { button, chip, FIELD } from "@/features/ui/design";

/**
 * Gemeinsames Aussehen der Find-Seiten (Konzeptboard 37): Karten, Knoepfe, Felder, Chips.
 * Eine Stelle - die Seiten behalten ihre Inhalte und Aktionen.
 */
export const FIND_CARD = "rounded-card border border-line bg-surface p-5 md:p-6";
export const FIND_PRIMARY = button("primary");
export const FIND_SECONDARY = button("secondary");
export const FIND_FIELD = `mt-2 ${FIELD}`;
export const FIND_CHIP = chip("neutral");
