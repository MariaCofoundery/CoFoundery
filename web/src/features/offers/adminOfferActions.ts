"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePlatformAdmin } from "@/features/moderation/access";
import {
  ADMIN_REQUEST_STATUSES,
  adminOfferErrorResult,
  OFFER_AUDIENCES,
  OFFER_FORMATS,
  OFFER_KINDS,
  OFFER_STATUSES,
  isOfferArea,
  slugFromTitle,
} from "@/features/offers/offerModel";

/**
 * Angebote von Made2Found pflegen (20270709120000). Nur fuer das Plattform-Team; jede Aktion ruft eine admin_-Funktion,
 * die selbst noch einmal prueft.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const LIST = "/admin/angebote";
const REQUESTS = "/admin/angebote/anfragen";

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function refresh() {
  revalidatePath(LIST);
  revalidatePath("/unterstuetzung/angebote");
}

export async function adminSaveOfferAction(formData: FormData) {
  const client = await requirePlatformAdmin();
  const id = text(formData, "id");
  const title = text(formData, "title");
  const number = Number(text(formData, "number"));
  const area = text(formData, "area");
  const { data, error } = await client.rpc("admin_save_m2f_offer", {
    p_id: UUID.test(id) ? id : null,
    p_kind: OFFER_KINDS.find((kind) => kind === text(formData, "kind")) ?? "workshop",
    p_slug: text(formData, "slug") || slugFromTitle(title),
    p_number: Number.isInteger(number) && number > 0 ? number : null,
    p_area: isOfferArea(area) ? area : null,
    p_title: title,
    p_focus: text(formData, "focus"),
    p_summary: text(formData, "summary"),
    p_body: text(formData, "body"),
    p_audience: formData.getAll("audience").filter((value) => OFFER_AUDIENCES.includes(value as (typeof OFFER_AUDIENCES)[number])),
    p_formats: formData.getAll("formats").filter((value) => OFFER_FORMATS.includes(value as (typeof OFFER_FORMATS)[number])),
    p_duration: text(formData, "duration"),
    p_price_note: text(formData, "priceNote"),
    p_internal_note: text(formData, "internalNote"),
  });
  const back = UUID.test(id) ? `${LIST}/${id}` : `${LIST}/neu`;
  if (error || typeof data !== "string") redirect(`${back}?ergebnis=${adminOfferErrorResult(error?.message)}`);
  refresh();
  redirect(`${LIST}/${data}?ergebnis=saved`);
}

export async function adminSetOfferStatusAction(id: string, status: string) {
  const client = await requirePlatformAdmin();
  const valid = UUID.test(id) && OFFER_STATUSES.includes(status as (typeof OFFER_STATUSES)[number]);
  const { error } = valid ? await client.rpc("admin_set_m2f_offer_status", { p_id: id, p_status: status }) : { error: { message: "offer_invalid" } };
  refresh();
  redirect(`${LIST}/${UUID.test(id) ? id : ""}?ergebnis=${error ? adminOfferErrorResult(error.message) : "status"}`);
}

export async function adminSetOfferLeadsAction(formData: FormData) {
  const client = await requirePlatformAdmin();
  const id = text(formData, "id");
  const users = formData.getAll("leads").filter((value): value is string => typeof value === "string" && UUID.test(value));
  const { error } = UUID.test(id) ? await client.rpc("admin_set_m2f_offer_leads", { p_id: id, p_users: users }) : { error: { message: "offer_invalid" } };
  refresh();
  redirect(`${LIST}/${UUID.test(id) ? id : ""}?ergebnis=${error ? adminOfferErrorResult(error.message) : "leads"}#leitung`);
}

export async function adminSetOffersVisibleAction(enabled: boolean) {
  const client = await requirePlatformAdmin();
  const { error } = await client.rpc("admin_set_platform_switch", { p_key: "offers_visible", p_enabled: enabled });
  refresh();
  revalidatePath("/", "layout");
  redirect(`${LIST}?ergebnis=${error ? "error" : "gate"}`);
}

export async function adminAnswerOfferRequestAction(formData: FormData) {
  const client = await requirePlatformAdmin();
  const id = text(formData, "requestId");
  const status = ADMIN_REQUEST_STATUSES.find((value) => value === text(formData, "status"));
  const { error } =
    UUID.test(id) && status
      ? await client.rpc("admin_answer_m2f_offer_request", { p_id: id, p_status: status, p_reply: text(formData, "reply") })
      : { error: { message: "offer_request_invalid" } };
  revalidatePath(REQUESTS);
  redirect(`${REQUESTS}?ergebnis=${error ? adminOfferErrorResult(error.message) : "answered"}#anfrage-${id}`);
}

export async function adminSetOfferRequestNoteAction(formData: FormData) {
  const client = await requirePlatformAdmin();
  const id = text(formData, "requestId");
  const { error } = UUID.test(id) ? await client.rpc("admin_set_m2f_offer_request_note", { p_id: id, p_note: text(formData, "note") }) : { error: { message: "offer_request_invalid" } };
  revalidatePath(REQUESTS);
  redirect(`${REQUESTS}?ergebnis=${error ? adminOfferErrorResult(error.message) : "noted"}#anfrage-${id}`);
}
