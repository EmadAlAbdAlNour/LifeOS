# Web platform capability study — App Lock and Notifications

**Reviewed:** 2026-12-22  
**Scope:** Web counterpart to the native mobile capabilities in the official parity baseline.

## 1. App Lock: WebAuthn / passkeys

### Finding

The mobile app uses the platform authenticator / device-authentication flow. On the web, the closest standards-based mechanism is **WebAuthn user verification**. The browser can ask an authenticator to verify the user; depending on the device and authenticator this may use biometrics, a device PIN, or another local verification method. The site cannot promise that a fingerprint specifically will appear.

WebAuthn is available only in a secure context (HTTPS, with localhost as a development exception). A relying party must generate a fresh challenge and verify the returned assertion on the server. Server verification includes the challenge, expected origin and RP ID, credential ownership and signature. Simply calling `navigator.credentials.get()`, storing a Boolean in local storage, or showing a “fingerprint enabled” switch is not an app lock.

### Required implementation before exposing a setting

1. Add a credential store for user-owned WebAuthn public keys, credential IDs, transports and sign-counter / backup metadata as applicable.
2. Add authenticated registration-options and registration-verification endpoints, plus authentication-options and authentication-verification endpoints. Generate one-time, expiring challenges server-side.
3. Verify every assertion on the server (challenge, origin, RP ID, signature, user binding and credential status) using a maintained WebAuthn server library.
4. Add a genuine re-authentication gate to sensitive web routes and session-resume / lock-after-inactivity behavior. Define recovery when the authenticator is unavailable; never lock users out of their account.
5. Require explicit enrollment and test cancellation, unavailable authenticators, multiple credentials, cross-device passkeys, origin mismatch, challenge replay and lost-device recovery.

### Recommendation

Treat this as **Web passkey re-authentication**, not a promise of native fingerprint app-lock equivalence. Do not ship a UI toggle until registration, verification, the route gate and recovery path are implemented and tested. There is no correct front-end-only substitute.

## 2. Notifications: Web Push

### Finding

The Push API can deliver messages to an active service worker even when the app page is not currently loaded. It therefore can provide a useful web counterpart to native scheduled reminders, but it is not the same as scheduling a local notification entirely on the device.

A complete web implementation needs:
- A registered service worker with `push`, `notificationclick` and subscription-change handling.
- A user gesture to request notification permission, followed by a PushManager subscription.
- Secure persistence of the subscription endpoint and encryption keys, scoped to the authenticated user. Treat the endpoint as a secret capability URL and protect subscription endpoints against CSRF.
- VAPID public/private keys, with the private key stored only as a server secret, and a server sender that encrypts and sends Web Push payloads.
- A server-side scheduler/worker (or scheduled job) that evaluates each user's reminder preferences and timezone and sends reminders at the intended local times. An in-page timer is not sufficient when the browser is closed.
- Unsubscribe, expired-subscription cleanup, device management, permission-denied states, quiet hours and delivery failure handling.

### Recommendation

Web Push is technically viable for reminders, subject to browser permission and platform support, but requires backend and deployment work. It should be delivered as a **web push reminder channel**, not a superficial notification toggle. Build the service worker, subscription APIs/storage, VAPID sender and scheduler as one tested feature before enabling it in Settings.

## 3. Current LifeOS classification

Neither a complete WebAuthn credential lifecycle nor a Web Push subscription/sender/scheduler is present in this parity branch's web implementation. The mobile-native capabilities remain platform-specific until these prerequisites are built. They are recorded as planned web equivalents rather than falsely marked as complete.

## References

- MDN — [Web Authentication API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API): secure-context requirement, relying-party flow and server verification.
- MDN — [Passkeys](https://developer.mozilla.org/en-US/docs/Web/Security/Authentication/Passkeys): platform versus roaming authenticators and public-key model.
- MDN — [Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API): service worker, PushManager, subscription and background message model.
- Chrome for Developers — [Passkeys orientation](https://developer.chrome.com/docs/modern-web-guidance/guides/security/passkeys): secure-context and RP-ID deployment constraints.
