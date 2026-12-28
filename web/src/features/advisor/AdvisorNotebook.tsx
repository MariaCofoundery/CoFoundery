import { getTranslations } from "next-intl/server";
import {
  completeAdvisorFollowUpForAction,
  saveAdvisorFollowUpForAction,
  saveAdvisorNoteAction,
} from "@/features/advisor/notebookActions";
import type { AdvisorFollowUp, AdvisorPrivateNote, NoteAnchor } from "@/features/advisor/notebookData";
import { SubmitButton } from "@/features/ui/SubmitButton";
import { berlinToday } from "@/lib/berlinTime";

/**
 * Die Handakte - Notiz und Wiedervorlage, an einem Ort.
 *
 * SIE STEHT UNTER DEM MATERIAL, auf das sie sich bezieht. Genau das war der
 * Grund, sie überhaupt zu bauen: Wer beruflich begleitet, führt Notizen, und
 * die mussten bisher in ein anderes Werkzeug - getrennt von dem, worüber sie
 * handeln.
 *
 * SIE GEHÖRT DEM, DER SIE SCHREIBT. Nicht der begleiteten Person, nicht den
 * anderen Advisors derselben Organisation. Das hält die Datenbank selbst, und
 * es steht auch dabei: Ein Feld, von dem man nicht weiß, wer es liest,
 * schreibt sich anders.
 *
 * EINE NOTIZ JE MANDAT, nicht je Sitzung. Sitzungen gibt es in diesem Produkt
 * nicht als Gegenstand; sie zu erfinden, nur um Notizen zu datieren, wäre ein
 * Modell für eine Funktion statt umgekehrt. Wer datieren will, schreibt ein
 * Datum in den Text.
 */
export async function AdvisorNotebook({
  anchor,
  note,
  followUp,
  saved,
  error,
  hideNote = false,
}: {
  anchor: NoteAnchor;
  note: AdvisorPrivateNote;
  followUp: AdvisorFollowUp | null;
  saved?: string;
  error?: string;
  /** Im Team-Arbeitsplatz eines Programms stehen die Notizen seit 09.12.2026 als Zettel im Notizblock; hier bleibt nur die Wiedervorlage. */
  hideNote?: boolean;
}) {
  const t = await getTranslations("advisor.notebook");
  const open = followUp && !followUp.completedAt;

  return (
    <section
      id="notebook"
      className="mt-8 scroll-mt-6 rounded-card border border-line bg-page p-6"
    >
      <h2 className="text-base font-semibold text-ink">{t("title")}</h2>
      {/* Wer es liest, steht dabei - ein Feld ohne diese Auskunft schreibt
          sich anders. */}
      <p className="mt-1 max-w-2xl text-body text-muted">{t("private")}</p>

      {error ? (
        <p className="mt-3 rounded-control border border-rose-200 bg-rose-50 px-4 py-2 text-small text-rose-800">
          {t(`errors.${error === "forbidden" || error === "due" ? error : "save"}`)}
        </p>
      ) : null}
      {saved ? (
        <p className="mt-3 text-body text-emerald-800">{t("saved")}</p>
      ) : null}

      {hideNote ? null : (
      <form action={saveAdvisorNoteAction} className="mt-4">
        <input type="hidden" name="anchorKind" value={anchor.kind} />
        <input type="hidden" name="anchorId" value={anchor.id} />
        <label className="block">
          <span className="block text-xs font-semibold text-muted">
            {t("noteLabel")}
          </span>
          <textarea
            name="body"
            rows={6}
            defaultValue={note.body}
            maxLength={20000}
            placeholder={t("notePlaceholder")}
            className="mt-1 w-full rounded-control border border-line bg-surface px-3 py-2 text-body"
          />
        </label>
        <SubmitButton
          label={t("saveNote")}
          pendingLabel={t("pending")}
          className="mt-2 inline-flex min-h-11 items-center rounded-control bg-action px-4 text-small font-semibold text-white"
        />
      </form>
      )}

      <form action={saveAdvisorFollowUpForAction} className="mt-6 border-t border-line pt-5">
        <input type="hidden" name="anchorKind" value={anchor.kind} />
        <input type="hidden" name="anchorId" value={anchor.id} />
        <p className="text-xs font-semibold text-muted">
          {t("followUpLabel")}
        </p>
        <div className="mt-2 flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="block text-xs text-muted">{t("dueOn")}</span>
            <input
              type="date"
              name="dueOn"
              min={berlinToday()}
              defaultValue={followUp?.dueOn ?? ""}
              className="mt-1 rounded-control border border-line bg-surface px-3 py-2 text-small"
            />
          </label>
          <label className="min-w-0 flex-1">
            <span className="block text-xs text-muted">{t("followUpNote")}</span>
            <input
              name="note"
              defaultValue={followUp?.note ?? ""}
              maxLength={2000}
              placeholder={t("followUpPlaceholder")}
              className="mt-1 w-full rounded-control border border-line bg-surface px-3 py-2 text-small"
            />
          </label>
          <SubmitButton
            label={t("saveFollowUp")}
            pendingLabel={t("pending")}
            className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-4 text-small font-medium text-ink-soft"
          />
        </div>
      </form>

      {open ? (
        <form action={completeAdvisorFollowUpForAction} className="mt-3">
          <input type="hidden" name="anchorKind" value={anchor.kind} />
          <input type="hidden" name="anchorId" value={anchor.id} />
          <SubmitButton
            label={t("markDone")}
            pendingLabel={t("pending")}
            className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-4 text-small font-medium text-ink-soft"
          />
        </form>
      ) : null}

      {/* Dass die Handakte einen Widerruf überlebt, gehört hierher: Sonst
          schreibt niemand etwas hinein, was länger gelten soll. NICHT bei einem
          Programm-Team: Dort wird sie mit dem Ende des Programms geloescht
          (Trigger in 20270209120000) - das sagt die Seite selbst. */}
      {anchor.kind !== "program" ? <p className="mt-5 text-xs leading-5 text-muted">{t("survives")}</p> : null}
    </section>
  );
}
