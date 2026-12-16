export type DeleteDecision =
  | { ok: true }
  | { ok: false; status: 400 | 403 | 404; error: string };

/** An admin may delete someone else in the same gym. The account itself is removed on the server. */
export function decideMemberDelete(input: {
  callerId: string;
  callerRole: string | null;
  callerGymId: string | null;
  targetId: string;
  targetGymId: string | null;
  gymId: string;
}): DeleteDecision {
  if (!input.gymId || !input.targetId) {
    return { ok: false, status: 400, error: 'A gym and a person are required.' };
  }
  if (input.callerRole !== 'admin' || input.callerGymId !== input.gymId) {
    return { ok: false, status: 403, error: 'You can only delete people in your own gym.' };
  }
  if (input.targetId === input.callerId) {
    return { ok: false, status: 403, error: 'You cannot delete your own account.' };
  }
  if (!input.targetGymId) {
    return { ok: false, status: 404, error: 'That person is not in this gym.' };
  }
  if (input.targetGymId !== input.gymId) {
    return { ok: false, status: 403, error: 'You can only delete people in your own gym.' };
  }
  return { ok: true };
}
