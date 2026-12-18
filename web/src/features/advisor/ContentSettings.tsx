import { getTranslations } from "next-intl/server";
import { deleteContentItemAction, saveContentDefaultsAction, saveContentItemAction } from "@/features/advisor/contentSettingsActions";
import { BRAND_COLORS, BRAND_COLOR_STYLE, CHANNELS, CONTENT_KINDS, POST_STATUSES, type ContentDefaults, type ContentItem, type ContentKind } from "@/features/advisor/socialCalendarModel";
import { SubmitButton } from "@/features/ui/SubmitButton";
import { TILE, TILE_INPUT, TILE_LABEL } from "@/features/ui/FormControls";

/**
 * Content einmal einrichten (Entwurf 09.11.2026): Marken (mit Farbe), Content-Saeulen und Formate der Organisation, dazu der
 * Standard fuer neue Beitraege. Beim Anlegen eines Beitrags ist der Standard vorgewaehlt - man aendert nur, was diesmal
 * anders ist. Pflegen darf, wer das Recht "Termine, Formate und Materialien pflegen" hat (die Datenbank prueft es).
 */
export async function ContentSettings({
  orgId,
  items,
  defaults,
  members,
  canEdit,
  feedback,
}: {
  orgId: string;
  items: ContentItem[];
  defaults: ContentDefaults | null;
  members: { userId: string; name: string }[];
  canEdit: boolean;
  feedback: { error: boolean; saved: boolean };
}) {
  const t = await getTranslations("advisor.social.settings");
  const ts = await getTranslations("advisor.social");
  const of = (kind: ContentKind) => items.filter((item) => item.kind === kind);
  const select = (name: string, kind: ContentKind, value: string | null) => (
    <select name={name} defaultValue={value ?? ""} disabled={!canEdit} className={TILE_INPUT}>
      <option value="">{t("none")}</option>
      {of(kind).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
  );
  return (
    <div className="grid gap-5">
      {feedback.error ? <p role="alert" className="rounded-control border border-rose-200 bg-rose-50 px-4 py-3 text-small text-rose-800">{t("error")}</p> : feedback.saved ? <p role="status" className="rounded-control border border-emerald-200 bg-emerald-50 px-4 py-3 text-small text-emerald-900">{ts("saved")}</p> : null}
      <p className="max-w-3xl text-body leading-6 text-ink-soft">{t("intro")}</p>
      {!canEdit ? <p role="note" className="rounded-control border border-amber-200 bg-amber-50 px-4 py-3 text-small text-amber-950">{t("readOnly")}</p> : null}

      <div className="grid gap-4 lg:grid-cols-3">
        {CONTENT_KINDS.map((kind) => (
          <section key={kind} aria-labelledby={`content-${kind}`} className="advisor-card grid content-start gap-3 p-5">
            <h2 id={`content-${kind}`} className="text-lead font-bold text-ink">{t(`kinds.${kind}.title`)}</h2>
            <p className="text-small leading-5 text-muted">{t(`kinds.${kind}.hint`)}</p>
            <ul className="grid gap-2">
              {of(kind).map((item) => (
                <li key={item.id} className="flex min-h-12 items-center gap-2.5 rounded-control border border-line px-3">
                  {kind === "brand" ? <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 rounded" style={{ background: BRAND_COLOR_STYLE[item.color ?? "violet"].hex }} /> : null}
                  <span className="min-w-0 flex-1 truncate text-body font-semibold">{item.name}</span>
                  {canEdit ? (
                    <form action={deleteContentItemAction}>
                      <input type="hidden" name="orgId" value={orgId} />
                      <input type="hidden" name="id" value={item.id} />
                      <SubmitButton label={t("remove")} pendingLabel="…" className="inline-flex min-h-11 items-center px-2 text-small font-semibold text-muted underline-offset-4 hover:text-rose-800 hover:underline" />
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
            {canEdit ? (
              <form action={saveContentItemAction} className="grid gap-2 rounded-control border-[1.5px] border-dashed border-line p-3">
                <input type="hidden" name="orgId" value={orgId} />
                <input type="hidden" name="kind" value={kind} />
                <label className="block"><span className="sr-only">{t(`kinds.${kind}.add`)}</span><input name="name" required maxLength={60} placeholder={t(`kinds.${kind}.add`)} className={`${TILE_INPUT} w-full`} /></label>
                {kind === "brand" ? (
                  <fieldset className="flex flex-wrap gap-2">
                    <legend className="sr-only">{t("color")}</legend>
                    {BRAND_COLORS.map((color, index) => (
                      <label key={color} className="relative cursor-pointer">
                        <input type="radio" name="color" value={color} defaultChecked={index === 0} className="peer sr-only" />
                        <span aria-hidden="true" className="block h-8 w-8 rounded-control ring-offset-2 peer-checked:ring-2 peer-checked:ring-slate-900 peer-focus-visible:ring-2 peer-focus-visible:ring-violet-500" style={{ background: BRAND_COLOR_STYLE[color].hex }} />
                        <span className="sr-only">{t(`colors.${color}`)}</span>
                      </label>
                    ))}
                  </fieldset>
                ) : null}
                <SubmitButton label={`+ ${t(`kinds.${kind}.addShort`)}`} pendingLabel="…" className="inline-flex min-h-11 items-center justify-center rounded-control border border-line bg-surface px-4 text-small font-semibold text-action-ink hover:bg-violet-50" />
              </form>
            ) : null}
          </section>
        ))}
      </div>

      <section aria-labelledby="content-defaults" className="advisor-card grid gap-4 p-5 sm:p-6">
        <div>
          <h2 id="content-defaults" className="text-lead font-bold text-ink">{t("defaultsTitle")}</h2>
          <p className="mt-1 text-small leading-5 text-muted">{t("defaultsHint")}</p>
        </div>
        <form action={saveContentDefaultsAction} className="grid gap-4">
          <input type="hidden" name="orgId" value={orgId} />
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            <label className={TILE}><span className={TILE_LABEL}>{t("single.brand")}</span>{select("brandId", "brand", defaults?.brandId ?? null)}</label>
            <label className={TILE}>
              <span className={TILE_LABEL}>{ts("form.channels")}</span>
              <select name="channel" defaultValue={defaults?.channel ?? ""} disabled={!canEdit} className={TILE_INPUT}>
                <option value="">{t("none")}</option>
                {CHANNELS.map((channel) => <option key={channel} value={channel}>{ts(`channels.${channel}`)}</option>)}
              </select>
            </label>
            <label className={TILE}><span className={TILE_LABEL}>{t("single.pillar")}</span>{select("pillarId", "pillar", defaults?.pillarId ?? null)}</label>
            <label className={TILE}><span className={TILE_LABEL}>{t("single.format")}</span>{select("formatId", "format", defaults?.formatId ?? null)}</label>
            <label className={TILE}>
              <span className={TILE_LABEL}>{ts("form.approver")}</span>
              <select name="approver" defaultValue={defaults?.approverUserId ?? ""} disabled={!canEdit} className={TILE_INPUT}>
                <option value="">{t("nobodyNeeded")}</option>
                {members.map((member) => <option key={member.userId} value={member.userId}>{member.name}</option>)}
              </select>
            </label>
            <label className={TILE}>
              <span className={TILE_LABEL}>{t("startStatus")}</span>
              <select name="status" defaultValue={defaults?.status ?? ""} disabled={!canEdit} className={TILE_INPUT}>
                <option value="">{t("none")}</option>
                {POST_STATUSES.map((status) => <option key={status} value={status}>{ts(`status.${status}`)}</option>)}
              </select>
            </label>
          </div>
          {canEdit ? <SubmitButton label={t("saveDefaults")} pendingLabel="…" className="inline-flex min-h-[46px] items-center justify-self-start rounded-control bg-action px-6 text-body font-semibold text-white hover:bg-action-strong" /> : null}
        </form>
      </section>
    </div>
  );
}
