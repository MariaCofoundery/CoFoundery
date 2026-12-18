"use client";

import { blockConnectUserAction, reportConnectInteractionAction, unblockConnectUserAction } from "./connectActions";
import { ConnectSubmitButton } from "./ConnectSubmitButton";

export function ConnectSafetyActions({ otherUserId, contactRequestId, conversationId, returnTo, blockedByMe, interactionBlocked, copy }: {
  otherUserId: string;
  contactRequestId: string;
  conversationId?: string;
  returnTo: string;
  blockedByMe: boolean;
  interactionBlocked: boolean;
  copy: Record<string, string>;
}) {
  return <div className="mt-4 border-t border-line pt-4">
    {interactionBlocked ? <p className="text-small text-muted">{copy.blockedState}</p> : null}
    <div className="mt-2 flex flex-wrap gap-3">
      {blockedByMe ? <form action={unblockConnectUserAction}>
        <input type="hidden" name="other_user_id" value={otherUserId} /><input type="hidden" name="return_to" value={returnTo} />
        <ConnectSubmitButton label={copy.unblock} pendingLabel={copy.unblocking} className="min-h-11 text-small font-semibold text-muted underline-offset-4 hover:underline" />
      </form> : !interactionBlocked ? <form action={blockConnectUserAction} onSubmit={(event) => { if (!window.confirm(copy.blockConfirm)) event.preventDefault(); }}>
        <input type="hidden" name="other_user_id" value={otherUserId} /><input type="hidden" name="return_to" value={returnTo} />
        <ConnectSubmitButton label={copy.block} pendingLabel={copy.blocking} className="min-h-11 text-small font-semibold text-muted underline-offset-4 hover:underline" />
      </form> : null}
      <details data-network-report className="w-full min-w-0 sm:w-auto">
        <summary className="flex min-h-11 cursor-pointer items-center text-small font-semibold text-muted">{copy.report}</summary>
        <form action={reportConnectInteractionAction} className="mt-2 w-full space-y-3 rounded-card border border-line bg-page p-4 sm:w-96">
          <input type="hidden" name="contact_request_id" value={contactRequestId} /><input type="hidden" name="conversation_id" value={conversationId ?? ""} /><input type="hidden" name="return_to" value={returnTo} />
          <label className="block text-small font-medium">{copy.reportCategory}<select name="category" required className="mt-2 min-h-11 w-full rounded-control border border-line bg-surface px-3">
            {(["spam", "harassment", "misleading", "other"] as const).map((category) => <option key={category} value={category}>{copy[category]}</option>)}
          </select></label>
          <label className="block text-small font-medium">{copy.reportComment}<textarea name="comment" maxLength={1000} rows={3} className="mt-2 w-full rounded-control border border-line bg-surface px-3 py-2" /></label>
          <ConnectSubmitButton label={copy.reportSubmit} pendingLabel={copy.reporting} className="min-h-11 rounded-full bg-action px-5 text-small font-semibold text-white" />
        </form>
      </details>
    </div>
  </div>;
}
