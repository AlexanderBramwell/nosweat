export type GymDeleteDecision =
  | { ok: true }
  | { ok: false; status: 400 | 403; error: string };

/** Only the gym owner may delete that gym. */
export function decideGymDelete(input: {
  callerId: string;
  gymId: string;
  ownerId: string | null;
}): GymDeleteDecision {
  if (!input.gymId) {
    return { ok: false, status: 400, error: 'A gym is required.' };
  }
  if (!input.ownerId || input.ownerId !== input.callerId) {
    return { ok: false, status: 403, error: 'Only the gym owner can delete this gym.' };
  }
  return { ok: true };
}
