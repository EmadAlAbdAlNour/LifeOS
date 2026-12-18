// Life OS Mobile — the app lock's decisions
// Standards: NFR-SEC-002, FR-DATA-002
//
// The lock is a gate in front of the whole app, so what it does is kept here as
// plain functions: when it covers the screen, when it closes again, and what an
// unlock result means. A device that cannot authenticate at all must not be able
// to lock the user out of their own data.

export type UnlockOutcome = 'unlock' | 'stay-locked' | 'unlock-and-turn-off';

/** Failures that mean this device cannot authenticate right now, at all. */
const IMPOSSIBLE = new Set(['HARDWARE_UNAVAILABLE', 'BIOMETRICS_NOT_ENROLLED']);

/** What to do after an unlock attempt. */
export function unlockOutcome(result: { success: boolean; error?: string }): UnlockOutcome {
  if (result.success) return 'unlock';
  if (result.error && IMPOSSIBLE.has(result.error)) return 'unlock-and-turn-off';
  return 'stay-locked';
}

/** The lock covers the app only when it is on and this session has not opened it. */
export function lockIsShowing(enabled: boolean, sessionOpen: boolean): boolean {
  return enabled && !sessionOpen;
}

/** Leaving the app closes the session, so coming back asks again. */
export function shouldCloseSession(nextAppState: string): boolean {
  return nextAppState === 'background' || nextAppState === 'inactive';
}
