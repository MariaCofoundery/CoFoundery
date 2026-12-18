import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { deleteDoorAction, saveDoorAction, setDoorsOpenAction } from "@/features/connect/doors/doorsActions";
import { MAX_DOORS, type Door } from "@/features/connect/doors/doorCatalog";
import { DoorForm } from "@/features/connect/doors/DoorForm";
import { doorFormCopy, doorMeta, doorTitle } from "@/features/connect/doors/doorLabels";
import { SubmitButton } from "@/features/ui/SubmitButton";

/**
 * "Wen kannst du erreichen?" im Connect-Profil (Entwurf 10.11.2026): ersetzt das Freitextfeld "Wen kennst du?". Steht neben dem
 * Profilformular (eigene Formulare), ist freiwillig und fragt erst nach der ersten Tuer nach einer weiteren.
 */
export async function DoorsSection({ doors, doorsOpen, status, editId, creating, oldText, hasProfile }: { doors: Door[]; doorsOpen: boolean; status: string | null; editId: string | null; creating: boolean; oldText: string | null; hasProfile: boolean }) {
  const t = await getTranslations("connect.doors");
  const tt = (key: string, values?: Record<string, string | number>) => t(key, values);
  const copy = doorFormCopy(tt);
  const editing = editId ? doors.find((door) => door.id === editId) ?? null : null;
  const here = "/connect/profile#tueren";
  const full = doors.length >= MAX_DOORS;
  return (
    <section id="tueren" aria-labelledby="doors-title" className="mt-8 scroll-mt-24 rounded-card border border-line bg-surface p-5 sm:p-6">
      <h2 id="doors-title" className="font-sans text-2xl font-semibold text-ink">{t("title")}</h2>
      <p className="mt-1 max-w-2xl text-body leading-7 text-ink-soft">{t("intro")}</p>
      {status === "saved" ? <p role="status" className="mt-3 rounded-control bg-emerald-50 px-4 py-3 text-small text-emerald-900">{t("saved")}</p> : status === "limit" ? <p role="alert" className="mt-3 rounded-control bg-amber-50 px-4 py-3 text-small text-amber-900">{t("limit")}</p> : status === "duplicate" ? <p role="alert" className="mt-3 rounded-control bg-amber-50 px-4 py-3 text-small text-amber-900">{t("duplicate")}</p> : status === "error" ? <p role="alert" className="mt-3 rounded-control bg-rose-50 px-4 py-3 text-small text-rose-800">{t("error")}</p> : null}
      {oldText && doors.length === 0 ? (
        <div role="note" className="mt-4 rounded-card border border-line bg-page px-4 py-3">
          <p className="text-small font-semibold text-ink-soft">{t("oldText")}</p>
          <p className="mt-1 text-body leading-6 text-ink-soft">„{oldText}“</p>
          <p className="mt-1 text-xs leading-5 text-muted">{t("oldTextHint")}</p>
        </div>
      ) : null}

      <h3 className="mt-5 text-base font-semibold text-ink">{t("count", { count: doors.length, max: MAX_DOORS })}</h3>
      {doors.length === 0 ? <p className="mt-1 text-small text-ink-soft">{t("empty")}</p> : null}
      <ul className="mt-2 grid gap-2">
        {doors.map((door) => (
          <li key={door.id} className="flex flex-wrap items-center gap-3 rounded-card border border-line px-4 py-3">
            <span className="min-w-0 flex-1">
              <b className="block text-body text-ink">{doorTitle(tt, door)}</b>
              <span className="block text-small text-ink-soft">{[doorMeta(tt, door), t(`closeness.${door.closeness}.label`)].filter(Boolean).join(" · ")}</span>
              {door.note ? <span className="block text-small text-muted">„{door.note}“</span> : null}
            </span>
            <Link href={`/connect/profile?tuer_bearbeiten=${door.id}#tueren`} className="inline-flex min-h-11 items-center px-2 text-small font-semibold text-action-ink underline-offset-4 hover:underline">{t("edit")}</Link>
            <form action={deleteDoorAction}><input type="hidden" name="doorId" value={door.id} /><SubmitButton label={t("delete")} pendingLabel="…" className="inline-flex min-h-11 items-center px-2 text-small font-semibold text-muted hover:text-rose-800" /></form>
          </li>
        ))}
      </ul>

      {editing ? <div className="mt-4"><DoorForm copy={copy} initial={editing} action={saveDoorAction} onCancelHref={here} /></div> : creating ? <div className="mt-4"><DoorForm copy={copy} action={saveDoorAction} onCancelHref={here} /></div> : full ? <p className="mt-3 text-small text-ink-soft">{t("limit")}</p> : (
        <Link href="/connect/profile?tuer_neu=1#tueren" className="mt-3 inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-4 text-small font-semibold text-action-ink hover:bg-violet-50">+ {doors.length === 0 ? t("add") : t("addAnother")}</Link>
      )}

      {hasProfile && doors.length > 0 ? (
        <form action={setDoorsOpenAction} className="mt-5 flex flex-wrap items-center gap-3 rounded-card bg-page px-4 py-3">
          <input type="hidden" name="open" value={doorsOpen ? "no" : "yes"} />
          <span className="min-w-0 flex-1"><b className="block text-body text-ink">{t("open.label")}</b><span className="block text-small text-ink-soft">{doorsOpen ? t("open.on") : t("open.off")}</span></span>
          <SubmitButton label={doorsOpen ? t("open.pause") : t("open.resume")} pendingLabel="…" className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-4 text-small font-semibold text-ink hover:bg-page" />
        </form>
      ) : null}
    </section>
  );
}
