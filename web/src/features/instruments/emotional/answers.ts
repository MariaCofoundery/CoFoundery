import { ecItem, EC_ITEM_VERSION, type EcCareOption, type EcOptionId } from "@/features/instruments/emotional/registry";

/** Eine Antwort, wie sie die Oberflaeche schickt. Genau eine Form passend zum Format der Frage. */
export type EcAnswerInput =
  | { kind: "most_least"; most: EcOptionId; least: EcOptionId }
  | { kind: "scale"; value: number }
  | { kind: "did_not_occur" }
  | { kind: "choice"; option: EcCareOption };

/** Eine gespeicherte Antwort aus `get_my_emotional_competence` (Block 8: `value`). */
export type EcStoredAnswer = {
  item_key: string;
  item_version: string;
  scale_value?: number | null;
  most_option?: EcOptionId | null;
  least_option?: EcOptionId | null;
  choice_option?: EcCareOption | null;
  did_not_occur?: boolean;
  value?: number | null;
};

export type EcRpcArgs = {
  p_item_key: string; p_item_version: string; p_scale: number | null; p_most: EcOptionId | null;
  p_least: EcOptionId | null; p_choice: EcCareOption | null; p_did_not_occur: boolean;
};

const OPTION_IDS = ["A", "B", "C", "D"] as const;
const CARE = ["very", "mostly", "partly", "casual"] as const;
const isInt = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

/**
 * Prueft eine Antwort gegen das Format der Frage und baut die Argumente fuer `save_emotional_competence`.
 * Wirft bei allem, was nicht passt; die Datenbank prueft dasselbe noch einmal.
 */
export function ecAnswerArgs(itemKey: string, input: unknown): EcRpcArgs {
  const item = ecItem(itemKey);
  if (!item || !input || typeof input !== "object") throw new Error("invalid_ec_answer");
  const answer = input as Record<string, unknown>;
  const base: EcRpcArgs = { p_item_key: item.key, p_item_version: EC_ITEM_VERSION, p_scale: null, p_most: null, p_least: null, p_choice: null, p_did_not_occur: false };
  switch (item.format) {
    case "most_least": {
      const most = answer.most, least = answer.least;
      if (answer.kind !== "most_least" || !OPTION_IDS.includes(most as EcOptionId) || !OPTION_IDS.includes(least as EcOptionId) || most === least) throw new Error("invalid_ec_most_least");
      return { ...base, p_most: most as EcOptionId, p_least: least as EcOptionId };
    }
    case "agreement6":
      if (answer.kind !== "scale" || !isInt(answer.value, 1, 6)) throw new Error("invalid_ec_scale");
      return { ...base, p_scale: answer.value };
    case "frequency5":
      if (answer.kind === "did_not_occur") {
        if (!item.did_not_occur) throw new Error("invalid_ec_frequency");
        return { ...base, p_did_not_occur: true };
      }
      if (answer.kind !== "scale" || !isInt(answer.value, 1, 5)) throw new Error("invalid_ec_frequency");
      return { ...base, p_scale: answer.value };
    case "recent5":
      if (answer.kind !== "scale" || !isInt(answer.value, 1, 5)) throw new Error("invalid_ec_scale");
      return { ...base, p_scale: answer.value };
    case "care4":
      if (answer.kind !== "choice" || !CARE.includes(answer.option as EcCareOption)) throw new Error("invalid_ec_choice");
      return { ...base, p_choice: answer.option as EcCareOption };
  }
}

/** Die gespeicherte Antwort zurueck in die Form der Oberflaeche (zum Vorbelegen beim Zurueckgehen). */
export function ecInputFromStored(stored: EcStoredAnswer | undefined): EcAnswerInput | null {
  if (!stored) return null;
  if (stored.most_option && stored.least_option) return { kind: "most_least", most: stored.most_option, least: stored.least_option };
  if (stored.did_not_occur) return { kind: "did_not_occur" };
  if (stored.choice_option) return { kind: "choice", option: stored.choice_option };
  const value = stored.scale_value ?? stored.value;
  return typeof value === "number" ? { kind: "scale", value } : null;
}
