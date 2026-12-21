import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireSignedInForMessages } from "@/features/connect/conversationAccess";
import { retractConnectMessageAction, sendConnectMessageAction } from "@/features/connect/connectActions";
import { getConnectBlockState, getConnectConversation, getConnectMessages, getConnectProfilesByUserIds } from "@/features/connect/connectData";
import { ConnectMarkConversationRead } from "@/features/connect/ConnectMarkConversationRead";
import { ConnectSubmitButton } from "@/features/connect/ConnectSubmitButton";
import { ConnectPersonLink } from "@/features/connect/ConnectPersonLink";
import { ConnectSafetyActions } from "@/features/connect/ConnectSafetyActions";
import { knownKey } from "@/i18n/knownKey";
import { CONNECT_SAFETY_KEYS } from "@/features/connect/connectFeedbackKeys";
import { UserText } from "@/features/ui/UserText";
import { reportHref } from "@/features/moderation/reportTarget";

/**
 * Ein Gespraech - egal, woraus es entstanden ist.
 *
 * Umgezogen am 19.09.2026 von /connect/messages/[id] hierher. Der Grund steht
 * in `conversationAccess`: Das Postfach traegt jetzt auch Gespraeche aus Find,
 * und unter /connect waren die fuer jemanden ohne Connect-Mitgliedschaft
 * unerreichbar.
 *
 * Was ursprungsabhaengig ist, steht unten an `conversation.origin` - nicht an
 * einem fehlenden `listing_id`: Das ist auch bei einer ausgetretenen Person
 * leer und taugt nicht als Unterscheidung.
 */
export default async function ConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ conversationId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { conversationId } = await params;
  const [t, tReport, locale, query] = await Promise.all([
    getTranslations("connect"),
    getTranslations("moderation.safety.report"),
    getLocale(),
    searchParams,
  ]);
  const { client, user } = await requireSignedInForMessages(`/messages/${conversationId}`);
  const conversation = await getConnectConversation(client, conversationId);
  if (!conversation) notFound();
  // Die Gegenseite kann gegangen sein. Dann gibt es kein Profil, keinen
  // Blockzustand und keinen Namen - und das ist ein Zustand, kein Fehler.
  const { data: canSend } = await client.rpc("can_send_network_conversation", { p_conversation: conversationId });
  const counterpartGone = conversation.counterpart_user_id === null;
  const [messages, profiles, blockState] = await Promise.all([
    getConnectMessages(client, conversationId),
    conversation.counterpart_user_id
      ? getConnectProfilesByUserIds(client, [conversation.counterpart_user_id])
      : Promise.resolve(new Map()),
    conversation.counterpart_user_id
      ? getConnectBlockState(client, conversation.counterpart_user_id)
      : Promise.resolve({ blocked_by_current_user: false, interaction_blocked: false }),
  ]);
  const counterpartProfile = conversation.counterpart_user_id
    ? profiles.get(conversation.counterpart_user_id)
    : undefined;
  const counterpartName = conversation.counterpart_display_name ?? t("messages.formerMember");
  const dateTime = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });

  return <main className="group/conversation min-h-screen bg-page px-4 py-6 sm:px-6 sm:py-10">
    <div className="mx-auto max-w-3xl">
      <ConnectMarkConversationRead conversationId={conversationId} unreadCount={conversation.unread_count} />
      <Link href="/messages" className="inline-flex min-h-11 items-center text-small font-semibold text-muted">← {t("messages.backToInbox")}</Link>
      <header className="rounded-card border border-line bg-surface p-5 sm:p-7">
        <p className="text-xs font-semibold text-muted">{t("messages.eyebrow")}</p>
        <div className="mt-3"><ConnectPersonLink userId={conversation.counterpart_user_id} name={counterpartName} profile={counterpartProfile} avatarClassName="h-14 w-14 rounded-full object-cover" nameClassName="text-2xl font-semibold text-slate-950" /></div>
        {conversation.origin === "connect_contact" && conversation.listing_id ? <Link href={`/connect/listings/${conversation.listing_id}`} className="mt-2 inline-block text-small font-semibold text-action-ink underline-offset-4 hover:underline">{conversation.listing_title}</Link> : (conversation.origin === "connect_problem" || conversation.origin === "expert_request") && conversation.listing_title ? <p className="mt-2 text-small font-semibold text-action-ink">{conversation.listing_title}</p> : null}
        {/* Bei drei Urspruengen in einem Postfach muss dastehen, woher das
            Gespraech kommt - sonst raet man beim Lesen. */}
        <p className="mt-2 text-xs font-medium text-muted">{t(`messages.origins.${conversation.origin}`)}</p>
        {conversation.counterpart_user_id ? <ConnectSafetyActions otherUserId={conversation.counterpart_user_id} contactRequestId={conversation.contact_request_id ?? ""} conversationId={conversationId} returnTo={`/messages/${conversationId}`} blockedByMe={blockState.blocked_by_current_user} interactionBlocked={blockState.interaction_blocked} copy={{
          blockedState: t("safety.blockedState"), unblock: t("safety.unblock"), unblocking: t("safety.unblocking"), blockConfirm: t("safety.blockConfirm"),
          block: t("safety.block"), blocking: t("safety.blocking"), report: t("safety.report"), reportCategory: t("safety.reportCategory"), reportComment: t("safety.reportComment"),
          reportSubmit: t("safety.reportSubmit"), reporting: t("safety.reporting"), spam: t("safety.categories.spam"), harassment: t("safety.categories.harassment"),
          misleading: t("safety.categories.misleading"), other: t("safety.categories.other"),
        }} /> : null}
      </header>

      <section aria-label={t("messages.historyLabel")} className="mt-5 rounded-card border border-line bg-surface p-4 sm:p-6">
        {messages.length ? <ol className="space-y-4">
          {messages.map((message) => {
            const own = message.sender_user_id === user.id;
            // Ausgeblendet (Moderation, Stufe 2): Fuer die andere Seite steht kein Text darin, bis geprueft ist. Wer sie
            // geschrieben hat, sieht sie weiter.
            const hidden = message.hidden === true && !own;
            // Zurueckgenommen heisst: Der Text ist in der Datenbank geloescht, die Huelle bleibt, damit der Verlauf nicht springt.
            const retracted = !hidden && message.body === "";
            return <li key={message.id} className={`flex ${own ? "justify-end" : "justify-start"}`}>
              <article className={`max-w-[88%] rounded-card px-4 py-3 sm:max-w-[75%] ${retracted || hidden ? "border border-dashed border-line bg-transparent text-muted" : own ? "bg-action text-white" : "bg-page text-ink"}`}>
                <p className={`text-xs font-semibold ${own && !retracted ? "text-slate-300" : "text-muted"}`}>{own ? t("messages.you") : counterpartName}</p>
                {hidden ? <p className="mt-1 text-small italic leading-6">{t("messages.hiddenByModeration")}</p> : retracted ? <p className="mt-1 text-small italic leading-6">{t("messages.retracted")}</p> : <p className="mt-1 whitespace-pre-wrap break-words text-body"><UserText text={message.body} /></p>}
                {own && !retracted ? <details className="mt-2 text-xs"><summary className="inline-flex min-h-9 cursor-pointer items-center text-slate-300 underline underline-offset-2">{t("messages.retract")}</summary><form action={retractConnectMessageAction} className="mt-2 rounded-control bg-slate-800 p-3"><input type="hidden" name="conversation_id" value={conversationId} /><input type="hidden" name="message_id" value={message.id} /><p className="leading-5 text-slate-200">{t("messages.retractConfirm")}</p><button type="submit" className="mt-2 inline-flex min-h-9 items-center rounded-control bg-surface px-3 text-xs font-semibold text-ink">{t("messages.retractAction")}</button></form></details> : null}
                <div className="mt-2 flex items-center justify-between gap-3">
                  <time dateTime={message.created_at} className="block text-micro text-muted">{dateTime.format(new Date(message.created_at))}</time>
                  {/* Melden (Etappe 2, Schritt 2): an jeder Nachricht der anderen Seite. */}
                  {!own && !retracted && !hidden ? <Link href={reportHref("nachricht", message.id, `/messages/${conversationId}`)} className="inline-flex min-h-9 items-center text-micro font-semibold text-muted underline-offset-4 hover:underline">{tReport("link")}</Link> : null}
                </div>
              </article>
            </li>;
          })}
        </ol> : <div className="py-8 text-center"><h2 className="text-lg font-semibold text-ink">{t("messages.emptyTitle")}</h2><p className="mx-auto mt-2 max-w-xl text-body text-muted">{t("messages.emptyText")}</p></div>}
      </section>

      {knownKey(query.safety, CONNECT_SAFETY_KEYS) ? <p role="status" className="mt-5 rounded-card bg-emerald-50 p-4 text-small text-emerald-900">{t(`safety.success.${knownKey(query.safety, CONNECT_SAFETY_KEYS)}`)}</p> : null}
      {counterpartGone ? <div className="mt-5 rounded-card bg-page p-4">
        <p className="text-small font-semibold text-ink">{t("messages.counterpartGoneTitle")}</p>
        <p className="mt-1 text-body text-ink-soft">{t("messages.counterpartGoneText")}</p>
      </div> : blockState.interaction_blocked ? <p className="mt-5 rounded-card bg-page p-4 text-small text-ink-soft">{t("safety.chatStopped")}</p> : !canSend ? <p className="mt-5 rounded-card bg-page p-4 text-small">{t("lifecycle.historyOnly")}</p> : <form action={sendConnectMessageAction} className="sticky max-sm:static [@media(max-height:750px)]:static group-has-[[data-network-report][open]]/conversation:static bottom-3 mt-5 rounded-card border border-line bg-white/95 p-4 shadow-lg backdrop-blur sm:p-5">
        <input type="hidden" name="conversation_id" value={conversationId} />
        <label htmlFor="network-message" className="text-small font-semibold text-ink">{t("messages.composeLabel")}</label>
        <textarea id="network-message" name="body" required maxLength={2000} rows={3} className="mt-2 w-full resize-y rounded-card border border-line px-4 py-3 text-base outline-none focus:ring-4 focus:ring-slate-100" aria-describedby="network-message-hint" />
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p id="network-message-hint" className="text-xs text-muted">{query.error ? t("messages.error") : t("messages.hint")}</p>
          <ConnectSubmitButton label={t("messages.send")} pendingLabel={t("messages.sending")} className="min-h-11 rounded-full bg-action px-6 py-3 text-small font-semibold text-white" />
        </div>
      </form>}
    </div>
  </main>;
}
