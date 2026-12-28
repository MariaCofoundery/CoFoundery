import { WORKSTYLE_PRETEST_V5, type WorkstyleItem } from "@/features/instruments/workstyle/registry";

/** Eine Antwort der Fassung 5: Zweierwahl als Option (mit Anordnung), Skalen als Stufe 1-5, oder "Kann ich noch nicht einschätzen". */
export type WorkstyleCoreAnswer = Readonly<{
  assessment_key: "founder-workstyle-pretest";
  assessment_version: "8.5a-v5";
  item_key: string;
  item_version: string;
  response_value: number | null;
  response_option: string | null;
  missing_reason: "cannot_assess" | null;
  rendered_order: string[] | null;
}>;

/** v5: die 29 Produktfragen der Fassung 5 (Zweierwahl als Option, Skalen 1-5). */
export function parseWorkstyleV5Answer(itemKey: string, itemVersion: string, input: unknown): WorkstyleCoreAnswer {
  return parseCategoricalAnswer(WORKSTYLE_PRETEST_V5.items.find(item => item.item_key === itemKey), itemKey, itemVersion, input);
}

/** Preserve category identity and presentation independently from ordinal values. */
function parseCategoricalAnswer(item: WorkstyleItem | undefined, itemKey: string, itemVersion: string, input: unknown): WorkstyleCoreAnswer {
  if (!item || item.item_version !== itemVersion) throw new Error("unknown_workstyle_item");
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("invalid_workstyle_answer");
  const data = input as Record<string, unknown>;
  const keys = ["response_value", "response_option", "missing_reason", "rendered_order"];
  if (Object.keys(data).length !== keys.length || keys.some(key => !(key in data))) throw new Error("invalid_workstyle_answer");
  if (JSON.stringify(data.rendered_order) !== JSON.stringify(item.rendered_order ?? null)) throw new Error("invalid_workstyle_presentation");
  const value = data.response_value;
  const option = data.response_option;
  const missing = data.missing_reason;
  if ([value, option, missing].filter(v => v !== null).length !== 1) throw new Error("invalid_workstyle_answer");
  const categorical = item.response_format === "comparative";
  const valid = missing === "cannot_assess" || (categorical
    ? typeof option === "string" && item.options?.some(o => o.option_id === option)
    : typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5);
  if (!valid || (missing !== null && missing !== "cannot_assess")) throw new Error("invalid_workstyle_answer");
  return { assessment_key: "founder-workstyle-pretest", assessment_version: "8.5a-v5", item_key: itemKey, item_version: itemVersion,
    response_value: value as number | null, response_option: option as string | null, missing_reason: missing as "cannot_assess" | null,
    rendered_order: item.rendered_order ? [...item.rendered_order] : null };
}
