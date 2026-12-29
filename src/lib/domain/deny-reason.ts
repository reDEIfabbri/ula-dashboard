/**
 * The optional text of a denial (feature `deny_reason`). With it the task goes on and the AI makes
 * another plan; without it the task ends. Mirrors `approveTaskWait` and `maxDenyReason` in
 * UserLevelAssistant cmd/ulad/main.go (checked at dd3d049).
 */

/** Unicode code points, counted after `normalizeDenyReason`. */
export const MAX_DENY_REASON = 500;

/** As Go's strings.Join(strings.Fields(s), " "): line breaks and repeated spaces become one space. */
export const normalizeDenyReason = (text: string): string => text.replace(/\p{White_Space}+/gu, ' ').replace(/^ | $/g, '');

/** Length as ulad counts it (an emoji is one, not two as in `text.length`). */
export const denyReasonLength = (text: string): number => [...normalizeDenyReason(text)].length;

/** The request a text was typed for. A text must never be sent with the denial of another action. */
export const approvalKey = (t: { id: string; step: number; pending_command?: string }): string =>
	JSON.stringify([t.id, t.step, t.pending_command ?? '']);
