# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Any path outside `/users/{userId}/cloudSaves/{slotId}` is strictly denied (`allow read, write: if false`).
2. **Strict Owner & Verified Identity**: Only an authenticated user with `request.auth.uid == userId` and `request.auth.token.email_verified == true` may create, update, delete, or read documents under `/users/{userId}/cloudSaves/{slotId}`.
3. **Path Variable Hardening**: Both `{userId}` and `{slotId}` MUST satisfy `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) on single-document operations (`get`, `create`, `update`, `delete`).
4. **Schema Strictness (Anti-Shadow-Field)**: `create` requires all 19 canonical keys and rejects any extra keys via `hasAll` + `hasOnly`. `update` strictly wraps the entire block in `isValidCloudSaveSlot(incoming())` and enumerates exact `affectedKeys().hasOnly(...)` per action branch (`sync_snapshot` vs `position_checkpoint`).
5. **Immutable Ownership & Timestamps**: `userId`, `slotId`, and `createdAt` are immutable after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
6. **Bounded Payloads & No Heavy Blobs**: Strings (`deviceLabel`, `activeRoomId`), numbers (`playerX`, `playerY`, `dayCount`, `stamina`, `allowanceCoins`, `campusReputation`, `alibiHeatRisk`, `totalCampusTubeViews`, `exposureRate`), `progressMap` (max 60 keys), and `photos` array (max 40 entries, element 0 verified when non-empty) are bounded to prevent DoW/resource exhaustion.
7. **Secure List Queries**: `allow list` validates `isSignedIn() && request.auth.uid == userId && resource.data.userId == request.auth.uid` without `get()` or `exists()`.

---

## 2. The "Dirty Dozen" Attack Payloads (All MUST fail with `PERMISSION_DENIED`)

1. **Unauthenticated Write**: `auth: null` writing to `/users/uid_alice/cloudSaves/main_slot`.
2. **Unverified Email Write**: `auth: { uid: 'uid_alice', token: { email_verified: false } }` creating/updating `/users/uid_alice/cloudSaves/main_slot`.
3. **Cross-User Read/Write (IDOR)**: `uid_bob` attempting `get`, `list`, `create`, `update`, or `delete` on `/users/uid_alice/cloudSaves/main_slot`.
4. **Identity Spoofing in Body**: `uid_bob` writing `/users/uid_bob/cloudSaves/main_slot` with `userId: "uid_alice"`.
5. **Shadow / Ghost Field Injection**: `uid_alice` creating or updating with an extra unexpected key `isAdmin: true` or `vipOverride: true`.
6. **Path ID Poisoning**: `uid_alice` creating `/users/uid_alice/cloudSaves/bad$id..hack` or a 300-char `slotId`.
7. **Server Timestamp Forgery**: `uid_alice` supplying a backdated/client-forged `createdAt` or `updatedAt` instead of `request.time`.
8. **Immortal Field Mutation**: `uid_alice` attempting to modify `createdAt`, `userId`, or `slotId` on `update`.
9. **Value Type Poisoning**: `uid_alice` updating `playerX: "not_a_number"` or `allowanceCoins: "999999"` or `photos: "string_not_list"`.
10. **Array Exhaustion (Denial of Wallet)**: `uid_alice` writing `photos` with `41` items (exceeding `<= 40` cap).
11. **Oversized String Poisoning**: `uid_alice` writing a `deviceLabel` of length `200` (exceeding `<= 80` cap).
12. **Out-of-Bounds / Unmatched Collection Access**: `uid_alice` attempting to read or write `/admins/uid_alice` or `/users/uid_alice/private/secrets`.
