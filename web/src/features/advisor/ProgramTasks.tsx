import { getTranslations } from "next-intl/server";
import { addProgramTaskCommentAction, checkProgramTaskItemAction, deleteProgramTaskAction, deleteProgramTaskCommentAction, moveProgramTaskAction, saveProgramTaskAction, setProgramTaskVisibilityAction } from "@/features/advisor/programTaskActions";
import type { ProgramTask, ProgramTaskComment, ProgramTaskPerson } from "@/features/advisor/programTasksData";
import { checklistToText } from "@/features/advisor/teamraumModel";
import { SubmitButton } from "@/features/ui/SubmitButton";
import { TILE, TILE_INPUT, TILE_LABEL } from "@/features/ui/FormControls";

const NEXT = { open: "doing", doing: "done", done: "open" } as const;

/**
 * Aufgaben im Programm (06.11.2026): gemeinsam zwischen dem Startup und seiner Organisation - oder privat. Beide Seiten
 * sehen dieselbe Liste und arbeiten daran; jede Aufgabe zeigt, wer sie angelegt hat. Private Aufgaben sieht nur, wer sie
 * angelegt hat. Eine Aufgabe zuweisen schickt einen Hinweis im Nachrichtensystem.
 */
export async function ProgramTasks({
  programId,
  side,
  tasks,
  comments,
  people,
  me,
  isOrgOwner,
  locale,
  today,
  saved,
  error,
}: {
  programId: string;
  side: "team" | "org";
  tasks: ProgramTask[];
  comments: ProgramTaskComment[];
  people: ProgramTaskPerson[];
  me: string;
  isOrgOwner: boolean;
  locale: string;
  today: string;
  saved: boolean;
  error: boolean;
}) {
  const t = await getTranslations("advisor.programTasks");
  const day = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "numeric", timeZone: "UTC" });
  // Ein Zeitpunkt (Kommentar) steht in Berliner Zeit - ein Datum ohne Uhrzeit (Frist) bleibt UTC, sonst rutscht es.
  const stamp = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "numeric", timeZone: "Europe/Berlin" });
  const nameOf = (userId: string | null) => (userId ? (userId === me ? t("me") : people.find((person) => person.userId === userId)?.name || t("unnamed")) : null);
  const open = tasks.filter((task) => task.status !== "done").sort((a, b) => (a.dueOn ?? "9999") < (b.dueOn ?? "9999") ? -1 : 1);
  const done = tasks.filter((task) => task.status === "done");
  const hidden = (extra: Record<string, string> = {}) => (
    <>
      <input type="hidden" name="programId" value={programId} />
      <input type="hidden" name="side" value={side} />
      {Object.entries(extra).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
    </>
  );

  const row = (task: ProgramTask) => {
    const overdue = task.status !== "done" && task.dueOn !== null && task.dueOn < today;
    const mine = task.createdByUserId === me;
    const own = comments.filter((comment) => comment.taskId === task.id);
    const checked = task.checklist.filter((item) => item.done).length;
    return (
      <li key={task.id} className={`rounded-card border border-line bg-surface ${task.status === "done" ? "opacity-80" : ""}`}>
        <div className="flex items-start gap-3 p-3.5">
          <form action={moveProgramTaskAction}>
            {hidden({ taskId: task.id, status: NEXT[task.status] })}
            <button type="submit" aria-label={t(`move.${task.status}`)} title={t(`move.${task.status}`)} className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 text-small font-bold ${task.status === "done" ? "border-violet-600 bg-action text-white" : task.status === "doing" ? "border-violet-500 bg-violet-100 text-action-ink" : "border-slate-400 bg-surface text-transparent hover:border-violet-500"}`}>
              {task.status === "done" ? "✓" : task.status === "doing" ? "…" : "✓"}
            </button>
          </form>
          <div className="min-w-0 flex-1">
            <p className={`text-body font-semibold text-ink ${task.status === "done" ? "line-through" : ""}`}>{task.title}</p>
            {task.details ? <p className="mt-0.5 whitespace-pre-line text-small leading-6 text-ink-soft">{task.details}</p> : null}
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-ink-soft">
              {task.visibility === "private" ? <span className="rounded-full bg-action px-2 py-0.5 font-semibold text-white">{t("private")}</span> : null}
              <span className={`rounded-full px-2 py-0.5 font-semibold ${task.status === "doing" ? "bg-violet-100 text-violet-900" : "bg-page text-ink-soft"}`}>{t(`status.${task.status}`)}</span>
              {task.dueOn ? <span className={overdue ? "font-semibold text-rose-700" : ""}>{t("due", { day: day.format(new Date(`${task.dueOn}T00:00:00Z`)) })}</span> : null}
              {task.assigneeUserId ? <span>{t("assignedTo", { name: nameOf(task.assigneeUserId) ?? "" })}</span> : null}
              <span>· {t("createdBy", { name: nameOf(task.createdByUserId) ?? t("formerMember") })}</span>
              {task.checklist.length > 0 ? <span>· ☑ {checked}/{task.checklist.length}</span> : null}
              {own.length > 0 ? <span>· {t("commentCount", { count: own.length })}</span> : null}
            </p>
            {task.checklist.length > 0 ? (
              <ul className="mt-2 grid gap-1">
                {task.checklist.map((item, index) => (
                  <li key={`${index}-${item.text}`}>
                    <form action={checkProgramTaskItemAction} className="flex items-center gap-2">
                      {hidden({ taskId: task.id, index: String(index), done: item.done ? "no" : "yes" })}
                      <button type="submit" aria-label={item.done ? t("uncheck", { item: item.text }) : t("check", { item: item.text })} className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 text-xs ${item.done ? "border-violet-600 bg-action text-white" : "border-slate-400 bg-surface text-transparent hover:border-violet-500"}`}>✓</button>
                      <span className={`text-body ${item.done ? "text-muted line-through" : "text-ink"}`}>{item.text}</span>
                    </form>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-0.5">
            {mine ? (
              <form action={setProgramTaskVisibilityAction}>
                {hidden({ taskId: task.id, visibility: task.visibility === "private" ? "shared" : "private" })}
                <SubmitButton label={task.visibility === "private" ? t("share") : t("makePrivate")} pendingLabel="…" className="inline-flex min-h-9 items-center px-2 text-small font-semibold text-action-ink underline-offset-4 hover:underline" />
              </form>
            ) : null}
            {mine || (isOrgOwner && task.visibility === "shared") ? (
              <form action={deleteProgramTaskAction}>
                {hidden({ taskId: task.id })}
                <SubmitButton label={t("delete")} pendingLabel="…" className="inline-flex min-h-9 items-center px-2 text-small font-medium text-rose-700 underline-offset-4 hover:underline" />
              </form>
            ) : null}
          </div>
        </div>
        <details className="border-t border-line px-3.5">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-small font-semibold text-action-ink">{t("moreTitle", { count: own.length })}</summary>
          <div className="grid gap-4 pb-4 pt-1">
            {own.length > 0 ? (
              <ul className="grid gap-2">
                {own.map((comment) => (
                  <li key={comment.id} className="rounded-control bg-page px-3.5 py-2.5">
                    <div className="flex flex-wrap items-baseline gap-x-2 text-small text-ink-soft">
                      <span className="font-semibold text-ink">{nameOf(comment.authorUserId) ?? t("formerMember")}</span>
                      <span>{stamp.format(new Date(comment.createdAt))}</span>
                      {comment.authorUserId === me ? (
                        <form action={deleteProgramTaskCommentAction} className="ml-auto">
                          {hidden({ commentId: comment.id })}
                          <SubmitButton label={t("deleteComment")} pendingLabel="…" className="text-small font-medium text-rose-700 underline-offset-4 hover:underline" />
                        </form>
                      ) : null}
                    </div>
                    <p className="mt-0.5 whitespace-pre-line text-body leading-6 text-ink">{comment.body}</p>
                  </li>
                ))}
              </ul>
            ) : null}
            <form action={addProgramTaskCommentAction} className="grid gap-2">
              {hidden({ taskId: task.id })}
              <label className={TILE}><span className={TILE_LABEL}>{t("commentLabel")}</span><textarea name="body" required rows={2} maxLength={2000} placeholder={t("commentPlaceholder")} className={`${TILE_INPUT} resize-y font-normal`} /></label>
              <SubmitButton label={t("commentAdd")} pendingLabel="…" className="inline-flex min-h-10 w-fit items-center rounded-control border border-line bg-surface px-4 text-small font-semibold text-ink hover:bg-page" />
            </form>
            <form action={saveProgramTaskAction} className="grid gap-2.5 border-t border-line pt-3">
              {hidden({ taskId: task.id })}
              <p className="text-small font-bold text-muted">{t("editTitle")}</p>
              <label className={TILE}><span className={TILE_LABEL}>{t("newTitle")}</span><input name="title" required maxLength={200} defaultValue={task.title} className={TILE_INPUT} /></label>
              <label className={TILE}><span className={TILE_LABEL}>{t("detailsLabel")}</span><textarea name="details" rows={2} maxLength={4000} defaultValue={task.details ?? ""} className={`${TILE_INPUT} resize-y font-normal`} /></label>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <label className={TILE}><span className={TILE_LABEL}>{t("dueLabel")}</span><input type="date" name="dueOn" defaultValue={task.dueOn ?? ""} className={TILE_INPUT} /></label>
                <label className={TILE}>
                  <span className={TILE_LABEL}>{t("statusLabel")}</span>
                  <select name="status" defaultValue={task.status} className={TILE_INPUT}>{(["open", "doing", "done"] as const).map((status) => <option key={status} value={status}>{t(`status.${status}`)}</option>)}</select>
                </label>
                {task.visibility === "shared" ? (
                  <label className={TILE}>
                    <span className={TILE_LABEL}>{t("assigneeLabel")}</span>
                    <select name="assignee" defaultValue={task.assigneeUserId ?? ""} className={TILE_INPUT}>
                      <option value="">{t("nobody")}</option>
                      {people.map((person) => <option key={person.userId} value={person.userId}>{person.userId === me ? t("me") : person.name || t("unnamed")}</option>)}
                    </select>
                  </label>
                ) : null}
              </div>
              <label className={TILE}><span className={TILE_LABEL}>{t("checklistLabel")}</span><textarea name="checklist" rows={3} defaultValue={checklistToText(task.checklist)} className={`${TILE_INPUT} resize-y font-normal`} /><span className="text-xs text-muted">{t("checklistHint")}</span></label>
              <SubmitButton label={t("save")} pendingLabel="…" className="inline-flex min-h-10 w-fit items-center rounded-control bg-action px-4 text-small font-semibold text-white hover:bg-action-strong" />
            </form>
          </div>
        </details>
      </li>
    );
  };

  return (
    <section id={`aufgaben-${programId}`} aria-labelledby={`program-tasks-title-${programId}`} className="scroll-mt-24">
      <h2 id={`program-tasks-title-${programId}`} className="font-sans text-[24px] font-semibold text-ink">{t(side === "team" ? "titleTeam" : "titleOrg")}</h2>
      <p className="mt-1 max-w-2xl text-body leading-6 text-ink-soft">{t(side === "team" ? "textTeam" : "textOrg")}</p>
      {saved ? <p role="status" className="mt-3 rounded-control border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-small text-emerald-900">{t("saved")}</p> : null}
      {error ? <p role="alert" className="mt-3 rounded-control border border-rose-200 bg-rose-50 px-4 py-2.5 text-small text-rose-800">{t("error")}</p> : null}

      <form action={saveProgramTaskAction} className="mt-4 grid gap-3 rounded-card border border-violet-200 bg-violet-50/60 p-4">
        {hidden()}
        <label className={TILE}>
          <span className={TILE_LABEL}>{t("newTitle")}</span>
          <input name="title" required maxLength={200} placeholder={t("newPlaceholder")} className={TILE_INPUT} />
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className={TILE}>
            <span className={TILE_LABEL}>{t("dueLabel")}</span>
            <input type="date" name="dueOn" className={TILE_INPUT} />
          </label>
          <label className={`${TILE} sm:col-span-2`}>
            <span className={TILE_LABEL}>{t("assigneeLabel")}</span>
            <select name="assignee" defaultValue="" className={TILE_INPUT}>
              <option value="">{t("nobody")}</option>
              {(["team", "org"] as const).map((group) => (
                <optgroup key={group} label={t(group === "team" ? "groupTeam" : "groupOrg")}>
                  {people.filter((person) => person.side === group).map((person) => <option key={person.userId} value={person.userId}>{person.userId === me ? t("me") : person.name || t("unnamed")}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        </div>
        <details>
          <summary className="inline-flex min-h-10 cursor-pointer items-center text-small font-semibold text-action-ink">{t("checklistAdd")}</summary>
          <label className={`${TILE} mt-1`}><span className={TILE_LABEL}>{t("checklistLabel")}</span><textarea name="checklist" rows={3} className={`${TILE_INPUT} resize-y font-normal`} /><span className="text-xs text-muted">{t("checklistHint")}</span></label>
        </details>
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-body text-ink">
            <input type="checkbox" name="visibility" value="private" className="size-5" />
            <span><span className="font-semibold">{t("onlyMe")}</span> <span className="text-ink-soft">– {t("onlyMeHint")}</span></span>
          </label>
          <span className="flex-1" />
          <SubmitButton label={t("add")} pendingLabel="…" className="inline-flex min-h-11 items-center rounded-control bg-action px-5 text-small font-semibold text-white hover:bg-action-strong" />
        </div>
      </form>

      {tasks.length === 0 ? <p className="mt-4 rounded-card border border-dashed border-line px-4 py-5 text-body text-ink-soft">{t("empty")}</p> : null}
      {open.length > 0 ? <ul className="mt-4 grid gap-2.5">{open.map(row)}</ul> : null}
      {done.length > 0 ? (
        <details className="mt-4">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-body font-semibold text-ink-soft">{t("doneTitle", { count: done.length })}</summary>
          <ul className="mt-2 grid gap-2.5">{done.map(row)}</ul>
        </details>
      ) : null}
    </section>
  );
}
