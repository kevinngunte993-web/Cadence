# Security Specification — Cadence Paid Accounts & Mission Credits

## 1. Data Invariants
1. A user document `/users/{userId}` can only be read (`get`) by its verified owner (`request.auth.uid == userId`) or the verified bootstrapped admin (`junejay503@gmail.com` with `email_verified == true`). No unauthenticated or cross-user listing is permitted.
2. Users cannot self-assign `role: 'admin'` on creation or escalate `role` on update; `uid` and `createdAt` are immutable once created, and `createdAt`/`updatedAt` must strictly equal `request.time`.
3. Missions (`/users/{userId}/missions/{missionId}`) and Payments (`/users/{userId}/payments/{paymentId}`) require an existing parent `/users/{userId}` document, must bind `ownerId == request.auth.uid`, enforce bounded string/array sizes, and cannot be mutated or deleted by users.
4. Credit balances and account activation proofs are additionally bound by server-signed HMAC-SHA256 `walletToken` certificates verified on every `/api/assistant/chat` and `/api/billing/*` request.

## 2. The "Dirty Dozen" Attack Payloads
1. **Self-Admin Registration**: `POST /users/attacker` with `role: "admin"` -> Denied.
2. **Shadow Field Injection**: `POST /users/attacker` with extra `isVip: true` -> Denied (`hasOnly` check).
3. **Spoofed Email Admin**: Unverified email token (`email_verified: false`) matching admin email -> Denied.
4. **Cross-User PII Read**: `GET /users/victim_uid` as another signed-in user -> Denied.
5. **Blanket User Scraping**: `LIST /users` as normal user -> Denied (`isAdmin()` only).
6. **Role Escalation Update**: `UPDATE /users/uid` changing `role` from `"user"` to `"admin"` -> Denied.
7. **Timestamp Backdating**: `CREATE /users/uid` with client-provided `createdAt` != `request.time` -> Denied.
8. **ID Poisoning**: `CREATE /users/uid/missions/{2000-char-id}` -> Denied (`isValidId` <= 128 chars).
9. **Orphaned Mission Write**: `CREATE /users/uid/missions/m1` before `/users/uid` exists -> Denied (`exists` parent gate).
10. **Unbounded Array Exhaustion**: `CREATE /users/uid/missions/m1` with `services` of 50 items -> Denied (`size() <= 6`).
11. **Payment Forgery Mutation**: `UPDATE` or `DELETE` on `/users/uid/payments/p1` -> Denied (`false`).
12. **Owner Spoofing in Subcollection**: `CREATE /users/uid/missions/m1` with `ownerId: "victim_uid"` -> Denied (`ownerId == request.auth.uid`).
