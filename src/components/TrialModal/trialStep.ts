/** A signed-in member skips creating an account and goes to card setup. */
export function nextTrialStep(isSignedIn: boolean): 2 | 3 {
  return isSignedIn ? 3 : 2;
}
