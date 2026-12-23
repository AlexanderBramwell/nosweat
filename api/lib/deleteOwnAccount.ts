export type OwnDeleteDecision =
  | { ok: true }
  | { ok: false; status: 403; error: string };

export const OWNER_DELETE_MESSAGE =
  'Delete the gym from the Data tab before deleting this account.';

/** A signed-in person may delete only their own account, and not while they own a gym. */
export function decideOwnAccountDelete(input: {
  sessionUserId: string;
  requestedUserId?: string | null;
  ownsGym: boolean;
}): OwnDeleteDecision {
  if (input.requestedUserId && input.requestedUserId !== input.sessionUserId) {
    return { ok: false, status: 403, error: 'You can only delete your own account.' };
  }
  if (input.ownsGym) {
    return { ok: false, status: 403, error: OWNER_DELETE_MESSAGE };
  }
  return { ok: true };
}
