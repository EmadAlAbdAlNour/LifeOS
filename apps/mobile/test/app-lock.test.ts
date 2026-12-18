// Life OS Mobile — the app lock's decisions
import { describe, expect, it } from 'vitest';
import { lockIsShowing, shouldCloseSession, unlockOutcome } from '../src/lib/app-lock';

describe('lockIsShowing', () => {
  it('covers the app when the lock is on and the session is closed', () => {
    expect(lockIsShowing(true, false)).toBe(true);
  });

  it('stays out of the way when the lock is off', () => {
    expect(lockIsShowing(false, false)).toBe(false);
  });

  it('stays out of the way once the session is open', () => {
    expect(lockIsShowing(true, true)).toBe(false);
  });
});

describe('shouldCloseSession', () => {
  it('closes the session when the app goes to the background', () => {
    expect(shouldCloseSession('background')).toBe(true);
  });

  it('leaves it open while the app is in use', () => {
    expect(shouldCloseSession('active')).toBe(false);
  });
});

describe('unlockOutcome', () => {
  it('opens the session on a successful unlock', () => {
    expect(unlockOutcome({ success: true })).toBe('unlock');
  });

  it('keeps the lock up when the attempt is cancelled or rejected', () => {
    expect(unlockOutcome({ success: false, error: 'user_cancel' })).toBe('stay-locked');
    expect(unlockOutcome({ success: false, error: 'authentication_failed' })).toBe('stay-locked');
  });

  it('turns the lock off rather than trapping a device that cannot authenticate', () => {
    expect(unlockOutcome({ success: false, error: 'HARDWARE_UNAVAILABLE' })).toBe('unlock-and-turn-off');
    expect(unlockOutcome({ success: false, error: 'BIOMETRICS_NOT_ENROLLED' })).toBe('unlock-and-turn-off');
  });
});
