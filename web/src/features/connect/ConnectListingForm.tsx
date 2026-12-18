"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { saveConnectListingAction } from "./connectActions";
import { ConnectSubmitButton } from "./ConnectSubmitButton";
import {
  CONNECT_CATEGORIES,
  CONNECT_DIRECTIONS,
  CONNECT_GEOGRAPHIC_SCOPES,
  CONNECT_REMOTE_MODES,
  CONNECT_VENTURE_STAGES,
  categorySupportsRemoteMode,
  categorySupportsVentureStage,
  type ConnectCategory,
  type ConnectListing,
} from "./connectTypes";
import { normalizeConnectLocations } from "./connectPresentation";
import { ConnectVisibilityField } from "./ConnectVisibilityField";
import { LISTING_GUIDED_LIMITS, LISTING_HELP_KINDS, LISTING_TIME_KINDS } from "./listingSummary";

const field = "mt-2 min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:ring-4 focus:ring-slate-100";
const hint = "mt-1 block text-xs leading-5 text-slate-500";

/**
 * WARUM DIESES BAUTEIL SEINE TEXTE SELBST HOLT:
 *
 * Bis 18.09.2026 bekam es `t` als Prop von der Seite. Eine Funktion laesst
 * sich aber nicht ueber die Server-Client-Grenze reichen - die Seite stuerzte
 * beim Rendern ab ("Application error", Digest 876835063), und zwar erst zur
 * Laufzeit: tsc, next build und die Tests waren alle gruen.
 *
 * Derselbe Fehler war schon einmal da. Der Grenzpruefer in
 * features/ui/clientBoundary fing damals eine Funktion, die als Literal
 * dastand - `t={t}` ist ein blosser Bezeichner und lief durch. Er kennt den
 * Fall jetzt.
 */
export function ConnectListingForm({ listing, direction, category, canPublish = true }: { listing?: ConnectListing | null; direction?: string; category?: ConnectCategory;
  /**
   * Ob ein aktives Connect-Profil vorliegt. Ohne eines weist die Datenbank
   * das Veroeffentlichen ab (enforce_network_publication) - der Entwurf geht
   * aber. Der Knopf, der nicht funktioniert, wird deshalb nicht angeboten;
   * der Hinweis dazu steht auf der Seite ueber dem Formular.
   */
  canPublish?: boolean }) {
  const t = useTranslations("connect");
  const [selectedCategory, setSelectedCategory] = useState<ConnectCategory>(listing?.category || category || "expertise");
  const [selectedDirection, setSelectedDirection] = useState<string>(listing?.direction || direction || "seeking");
  // Die Leitfragen gibt es nur beim Anlegen eines Gesuchs. Beim Bearbeiten steht
  // der Text schon im Kontext; ein zweites Feld wuerde ihn doppeln.
  const guided = !listing && selectedDirection === "seeking";
  const showRemote = categorySupportsRemoteMode(selectedCategory);
  const showStage = categorySupportsVentureStage(selectedCategory);

  return <form action={saveConnectListingAction} className="space-y-6">
    {listing ? <input type="hidden" name="id" value={listing.id} /> : null}
    <div className="grid gap-5 sm:grid-cols-2">
      <label className="text-small font-medium">{t("form.direction")}<select name="direction" value={selectedDirection} onChange={(event) => setSelectedDirection(event.target.value)} className={field}>{CONNECT_DIRECTIONS.map((value) => <option key={value} value={value}>{t(`directions.${value}`)}</option>)}</select></label>
      <label className="text-small font-medium">{t("form.category")}<select name="category" value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value as ConnectCategory)} className={field}>{CONNECT_CATEGORIES.map((value) => <option key={value} value={value}>{t(`categories.${value}`)}</option>)}</select></label>
    </div>
    <label className="block text-small font-medium">{t("form.title")}<input name="title" required minLength={5} maxLength={100} defaultValue={listing?.title} className={field} /></label>
    {guided ? <div className="space-y-5">
      <input type="hidden" name="guided" value="1" />
      <label className="block text-small font-medium">{t("form.guided.main")}<textarea name="summary" required minLength={20} maxLength={LISTING_GUIDED_LIMITS.main} rows={4} className={field} /><span className={hint}>{t("form.guided.mainHint")}</span></label>
      <label className="block text-small font-medium">{t("form.guided.tried")}<textarea name="tried" maxLength={LISTING_GUIDED_LIMITS.tried} rows={2} className={field} /><span className={hint}>{t("form.guided.triedHint")}</span></label>
      <label className="block text-small font-medium">{t("form.guided.stuck")}<textarea name="stuck" maxLength={LISTING_GUIDED_LIMITS.stuck} rows={2} className={field} /><span className={hint}>{t("form.guided.stuckHint")}</span></label>
      <fieldset><legend className="text-small font-medium">{t("form.guided.help")}</legend>
        <div className="mt-2 flex flex-wrap gap-2">{LISTING_HELP_KINDS.map((kind) => <label key={kind} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-small has-[:checked]:border-slate-900 has-[:checked]:bg-action has-[:checked]:text-white"><input type="checkbox" name="help" value={kind} className="sr-only" />{t(`form.guided.helpKinds.${kind}`)}</label>)}</div>
      </fieldset>
      <fieldset><legend className="text-small font-medium">{t("form.guided.time")}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-small has-[:checked]:border-slate-900 has-[:checked]:bg-action has-[:checked]:text-white"><input type="radio" name="time" value="" defaultChecked className="sr-only" />{t("form.guided.timeAny")}</label>
          {LISTING_TIME_KINDS.map((kind) => <label key={kind} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-small has-[:checked]:border-slate-900 has-[:checked]:bg-action has-[:checked]:text-white"><input type="radio" name="time" value={kind} className="sr-only" />{t(`form.guided.timeKinds.${kind}`)}</label>)}
        </div>
      </fieldset>
    </div> : <label className="block text-small font-medium">{t("form.summary")}<textarea name="summary" required minLength={20} maxLength={800} rows={6} defaultValue={listing?.summary} className={field} /><span className={hint}>{t("form.summaryHint")}</span></label>}
    <div className="grid gap-5 sm:grid-cols-2">
      <label className="text-small font-medium">{t("form.topics")}<input name="topics" defaultValue={listing?.topics.join(", ")} className={field} /><span className={hint}>{t("form.topicsHint", { max: 8 })}</span></label>
      <label className="text-small font-medium">{t("form.industries")}<input name="industries" defaultValue={listing?.industries.join(", ")} className={field} /><span className={hint}>{t("form.industriesHint", { max: 5 })}</span></label>
      <label className="text-small font-medium">{t("form.locations")}<input name="locations" defaultValue={normalizeConnectLocations(listing?.locations).join(", ")} className={field} /><span className={hint}>{t("form.locationsHint", { max: 3 })}</span></label>
      <label className="text-small font-medium">{t("form.scope")}<select name="geographic_scope" defaultValue={listing?.geographic_scope || ""} className={field}><option value="">{t("form.optional")}</option>{CONNECT_GEOGRAPHIC_SCOPES.map((value) => <option key={value} value={value}>{t(`scopes.${value}`)}</option>)}</select><span className={hint}>{t("form.scopeHint")}</span></label>
      {showRemote ? <label className="text-small font-medium">{t("form.remote")}<select name="remote_mode" defaultValue={listing?.remote_mode || ""} className={field}><option value="">{t("form.optional")}</option>{CONNECT_REMOTE_MODES.map((value) => <option key={value} value={value}>{t(`remote.${value}`)}</option>)}</select></label> : null}
      {showStage ? <label className="text-small font-medium">{t("form.stage")}<select name="venture_stage" defaultValue={listing?.venture_stage || ""} className={field}><option value="">{t("form.optional")}</option>{CONNECT_VENTURE_STAGES.map((value) => <option key={value} value={value}>{t(`stages.${value}`)}</option>)}</select></label> : null}
      <label className="text-small font-medium">{t("form.startsOn")}<input type="date" name="starts_on" defaultValue={listing?.starts_on || ""} className={field} /><span className={hint}>{t("form.startsOnHint")}</span></label>
      <label className="text-small font-medium">{t("form.endsOn")}<input type="date" name="ends_on" defaultValue={listing?.ends_on || ""} className={field} /><span className={hint}>{t("form.endsOnHint")}</span></label>
    </div>
    {selectedCategory === "investment" ? <p className="rounded-card bg-page p-4 text-small text-muted">{t("investmentNotice")}</p> : null}
    <ConnectVisibilityField initial={listing?.visibility} copy={{
      title: t("visibility.listingTitle"), membersOnly: t("visibility.membersOnly"), public: t("visibility.public"),
      publicHint: t("visibility.listingPublicHint"), confirm: t("visibility.listingConfirm"),
      previewTitle: t("visibility.publicFields"), previewItems: t("visibility.listingFields"),
    }} />
    <div className="flex flex-wrap gap-3">
      {canPublish && (!listing || listing.status === "draft" || listing.status === "active") ? (
        <ConnectSubmitButton intent="publish" label={t(listing?.status === "active" ? "actions.save" : "actions.publish")} pendingLabel={t("pending.publish")} className="min-h-11 rounded-full bg-action px-5 py-3 text-small font-semibold text-white" />
      ) : null}
      {listing?.status !== "active" && <ConnectSubmitButton intent="draft" label={t(listing && listing.status !== "draft" ? "actions.save" : "actions.saveDraft")} pendingLabel={t("pending.save")} className="min-h-11 rounded-full border border-line px-5 py-3 text-small font-semibold" />}
    </div>
  </form>;
}
