import { getTranslations } from "next-intl/server";
import type { OrgRole } from "@/features/advisor/orgRights";
import { saveOrgMemberCardAction } from "@/features/advisor/orgPeopleActions";
import type { MemberCard } from "@/features/advisor/orgPeopleData";
import { SubmitButton } from "@/features/ui/SubmitButton";
import { TILE, TILE_INPUT, TILE_LABEL } from "@/features/ui/FormControls";

type Member = { userId: string; displayName: string | null; role: OrgRole; status: string; isSelf: boolean };

/**
 * "Wer ist wer" fuer die Organisation (06.11.2026): je aktivem Mitglied eine Karte - Kurzzeile, ein paar Saetze,
 * Kontakt - und der Haken "Die Startups im Programm duerfen das sehen". Standard ist nicht sichtbar. Die Inhaberin
 * beschreibt die Leute, traegt den Kontakt ein, zeigt sie und bestimmt, WELCHE Startups sie sehen (alle oder
 * ausgewaehlte). Jede Person kann ihre Karte selbst aendern und sich selbst zuruecknehmen - dann zeigt die Inhaberin
 * sie nicht wieder.
 */
export async function OrgPeopleCards({
  orgId,
  members,
  cards,
  isOwner,
  canSelf = true,
  programs,
  back,
  savedUserId,
  error,
}: {
  orgId: string;
  members: Member[];
  cards: Map<string, MemberCard>;
  /** Wer die Organisation fuehrt (Admin, Koordination) und das Recht "Wer ist wer" hat: bearbeitet auch die Karten der anderen. */
  isOwner: boolean;
  /** Das Recht "Wer ist wer": die eigene Karte. */
  canSelf?: boolean;
  /** Die Startups im Programm - daraus waehlt die Inhaberin, wer wen sieht. */
  programs: { programId: string; name: string }[];
  back?: "setup";
  savedUserId: string | null;
  error: string | null;
}) {
  const t = await getTranslations("advisor.people");
  const active = members.filter((member) => member.status === "active");
  const shownCount = active.filter((member) => cards.get(member.userId)?.shown).length;
  const mine = active.find((member) => member.isSelf);
  // Wer noch nichts hat, steht zuerst offen: erst die eigene Karte, dann die der anderen.
  const ordered = [...active].sort((a, b) => Number(b.isSelf) - Number(a.isSelf));

  return (
    <section id="wer-ist-wer" aria-labelledby="people-title" className="scroll-mt-24 rounded-card border border-line bg-surface p-5 sm:p-6">
      <h2 id="people-title" className="font-sans text-[24px] font-semibold leading-tight text-ink">{t("title")}</h2>
      <p className="mt-1 max-w-2xl text-body leading-6 text-ink-soft">{t("text")}</p>
      <p className="mt-2 inline-flex rounded-full bg-violet-50 px-3 py-1 text-small font-semibold text-violet-900">{t("summary", { shown: shownCount, total: active.length })}</p>
      {error ? <p role="alert" className="mt-3 rounded-control border border-rose-200 bg-rose-50 px-4 py-2.5 text-small text-rose-800">{error === "hidden" ? t("errorHidden") : error === "audience" ? t("errorAudience") : t("errorFailed")}</p> : null}
      {mine && !cards.get(mine.userId)?.headline ? <p className="mt-3 rounded-control bg-amber-50 px-4 py-2.5 text-body text-amber-950">{t("describeYourself")}</p> : null}

      <ul className="mt-4 grid gap-3">
        {ordered.map((member) => {
          const card = cards.get(member.userId) ?? null;
          const canEdit = (member.isSelf && canSelf) || isOwner;
          const name = member.displayName?.trim() || t("unnamed");
          const status = card?.shown ? "shown" : card?.selfHidden ? "withdrawn" : "hidden";
          return (
            <li key={member.userId} className="rounded-card border border-line">
              <details open={savedUserId === member.userId || (member.isSelf && !card?.headline)}>
                <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center gap-3 px-4 py-3">
                  <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-100 text-body font-bold text-violet-900">{name.slice(0, 1).toUpperCase()}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-body font-semibold text-ink">{name}{member.isSelf ? ` (${t("you")})` : ""} <span className="font-normal text-muted">· {member.role === "owner" ? t("roleOwner") : t("roleAdvisor")}</span></span>
                    <span className="truncate text-small text-ink-soft">{card?.headline || t("noHeadline")}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${status === "shown" ? "bg-emerald-100 text-emerald-900" : status === "withdrawn" ? "bg-amber-100 text-amber-950" : "bg-page text-ink-soft"}`}>{t(`status.${status}`)}</span>
                </summary>
                {canEdit ? (
                  <form action={saveOrgMemberCardAction} className="grid gap-3 border-t border-line px-4 pb-4 pt-3">
                    <input type="hidden" name="orgId" value={orgId} />
                    <input type="hidden" name="userId" value={member.userId} />
                    {back ? <input type="hidden" name="back" value={back} /> : null}
                    <label className={TILE}>
                      <span className={TILE_LABEL}>{t("headline")}</span>
                      <input name="headline" maxLength={120} defaultValue={card?.headline ?? ""} placeholder={t("headlinePlaceholder")} className={TILE_INPUT} />
                    </label>
                    <label className={TILE}>
                      <span className={TILE_LABEL}>{t("about")}</span>
                      <textarea name="about" rows={3} maxLength={600} defaultValue={card?.about ?? ""} placeholder={t("aboutPlaceholder")} className={`${TILE_INPUT} resize-y font-normal leading-6`} />
                    </label>
                    <label className={TILE}>
                      <span className={TILE_LABEL}>{member.isSelf ? t("contact") : t("contactOther")}</span>
                      <input name="contact" maxLength={200} defaultValue={card?.contact ?? ""} placeholder={t("contactPlaceholder")} className={TILE_INPUT} />
                    </label>
                    <label className={`flex items-start gap-3 rounded-control px-3 py-3 ${card?.selfHidden && !member.isSelf ? "bg-amber-50" : "bg-[#F4F5FB]"}`}>
                      <input type="checkbox" name="shown" value="yes" defaultChecked={card?.shown ?? false} disabled={Boolean(card?.selfHidden && !member.isSelf)} className="mt-0.5 size-5 shrink-0" />
                      <span className="text-body leading-6 text-ink">
                        <span className="font-semibold">{t("showToStartups")}</span>
                        <span className="block text-small text-ink-soft">{card?.selfHidden && !member.isSelf ? t("selfHiddenNote") : member.isSelf ? t("showHintSelf") : t("showHintOther")}</span>
                      </span>
                    </label>
                    {isOwner ? (
                      <fieldset className="grid gap-2 rounded-control bg-[#F4F5FB] px-3 py-3">
                        <legend className="px-1 text-body font-semibold text-ink">{t("audienceTitle")}</legend>
                        <label className="flex min-h-11 items-center gap-3 text-body text-ink">
                          <input type="radio" name="audience" value="all" defaultChecked={!card?.programIds} className="size-5 shrink-0" />
                          {t("audienceAll")}
                        </label>
                        <label className="flex min-h-11 items-center gap-3 text-body text-ink">
                          <input type="radio" name="audience" value="selected" defaultChecked={Boolean(card?.programIds)} disabled={programs.length === 0} className="size-5 shrink-0" />
                          {t("audienceSelected")}
                        </label>
                        {programs.length > 0 ? (
                          <ul className="ml-8 grid gap-1">
                            {programs.map((program) => (
                              <li key={program.programId}>
                                <label className="flex min-h-10 items-center gap-3 text-body text-ink">
                                  <input type="checkbox" name="programId" value={program.programId} defaultChecked={card?.programIds?.includes(program.programId) ?? false} className="size-5 shrink-0" />
                                  {program.name}
                                </label>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="ml-8 text-small text-ink-soft">{t("audienceNone")}</p>
                        )}
                        <p className="text-small leading-5 text-ink-soft">{t("audienceHint")}</p>
                      </fieldset>
                    ) : null}
                    <SubmitButton label={t("save")} pendingLabel="…" className="inline-flex min-h-11 w-fit items-center rounded-control bg-action px-5 text-small font-semibold text-white hover:bg-action-strong" />
                  </form>
                ) : (
                  <p className="border-t border-line px-4 py-3 text-small text-ink-soft">{card?.about || t("noAbout")}</p>
                )}
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
