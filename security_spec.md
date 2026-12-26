# Security Specification — Stanley Marthin Purchasing Control

## 1. Data Invariants
1. Every document under `/users/{uid}` is strictly isolated to `request.auth.uid == uid`.
2. Every snapshot under `/users/{uid}/snapshots/{snapshotId}` must have `ownerId == uid == request.auth.uid` and `id == snapshotId`.
3. All write operations require an authenticated Google user with `request.auth.token.email_verified == true`.
4. Immutable fields (`uid`, `id`, `ownerId`, `createdAt`) cannot be modified after creation.
5. `createdAt` (on create) and `updatedAt` (on create/update) must strictly equal `request.time`.
6. Every string field has explicit `.size()` boundaries; every array field has a strict `.size() <= MAX` bound.
7. List queries on `/users/{uid}/snapshots` explicitly verify `resource.data.ownerId == request.auth.uid`.
8. No shadow/unknown fields are permitted on create (`hasOnly`) or update (`affectedKeys().hasOnly`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /users/alice/snapshots/snap-2026-12-25` with `auth = null`.
2. **Cross-User PII Read**: `GET /users/alice` by authenticated user `bob`.
3. **Cross-User Snapshot List**: `LIST /users/alice/snapshots` by authenticated user `bob`.
4. **Identity Spoofing on Create**: `CREATE /users/alice/snapshots/snap-1` by `alice` with `ownerId: "bob"`.
5. **Unverified Email Write**: `CREATE /users/alice` with `token.email_verified = false`.
6. **Shadow Field Injection**: `CREATE /users/alice` with extra field `isAdmin: true`.
7. **Shadow Field Update**: `UPDATE /users/alice/snapshots/snap-1` adding `role: "superadmin"`.
8. **Immutable Field Mutation**: `UPDATE /users/alice/snapshots/snap-1` changing `ownerId` or `createdAt`.
9. **Client Timestamp Forgery**: `CREATE /users/alice/snapshots/snap-1` with client-supplied `updatedAt` != `request.time`.
10. **ID Poisoning**: `CREATE /users/alice/snapshots/` with 300-character ID containing invalid symbols.
11. **Array Exhaustion (DoW)**: `UPDATE /users/alice/snapshots/snap-1` with `topUnitsPr` containing 500 items (`> 200`).
12. **Type Poisoning**: `UPDATE /users/alice/snapshots/snap-1` setting `prSummary.totalPr = "5361"` (string instead of number).
