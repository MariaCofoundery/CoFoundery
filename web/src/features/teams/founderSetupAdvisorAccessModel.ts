import {
  isFounderSetupItemKey,
  type FounderSetupItemKey,
} from "@/features/teams/founderSetupCatalog";
import type { FounderSetupResolutionStatus } from "@/features/teams/founderSetupModel";

/**
 * Die gemeinsam bestaetigten Founder-Setup-Inhalte, so wie eine begleitende Person sie lesen darf.
 *
 * Heute nur noch fuer die Programm-Begleitung (`get_program_confirmed_setup`). Die frueheren Setup-Freigaben aus der
 * Paar-Begleitung samt Rueckname-Feld sind seit dem 28.12.2026 mit ihren Tabellen entfernt.
 */
export type AdvisorConfirmedFounderSetupItem = {
  itemKey: FounderSetupItemKey;
  resolutionStatus: FounderSetupResolutionStatus;
  note: string;
  documentationReference: string | null;
  confirmedAt: string;
};

export type AdvisorConfirmedFounderSetupRow = {
  item_key: string;
  resolution_status: string;
  note: string;
  documentation_reference: string | null;
  confirmed_at: string;
};

function resolutionStatus(value: string): FounderSetupResolutionStatus | null {
  if (value === "clarified" || value === "documented" || value === "not_relevant") {
    return value;
  }
  return null;
}

export function buildAdvisorConfirmedFounderSetup(
  rows: AdvisorConfirmedFounderSetupRow[]
): AdvisorConfirmedFounderSetupItem[] {
  return rows.flatMap((row) => {
    const status = resolutionStatus(row.resolution_status);
    if (!isFounderSetupItemKey(row.item_key) || !status || !row.confirmed_at) return [];
    return [{
      itemKey: row.item_key,
      resolutionStatus: status,
      note: row.note,
      documentationReference: row.documentation_reference,
      confirmedAt: row.confirmed_at,
    }];
  });
}
