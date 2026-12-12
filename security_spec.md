# Excalidraw+ Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` contains email and profile data and is readable/writable ONLY by `request.auth.uid == userId` with `email_verified == true`.
2. **Master Gate Relational Sync**: Every workspace subcollection (`members`, `folders`, `scenes`, `versions`, `comments`, `libraries`) verifies membership against the parent `/workspaces/{workspaceId}` owner or `/workspaces/{workspaceId}/members/{uid}` document.
3. **Immutable Ownership & Timestamps**: `ownerId`, `workspaceId`, `authorId`, and `createdAt` can never be mutated after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
4. **Strict Keys & Volumetric Bounds**: All writes pass standalone `isValid[Entity]` helpers enforcing `hasAll`/`hasOnly` on create, `affectedKeys().hasOnly(...)` on update, `isValidId()` regex guards on path IDs, string `.size()` caps, and array `.size()` caps (`tags <= 10`, `elements <= 400`, `replies <= 50`).
5. **Public Share Isolation**: `/publicShares/{shareId}` contains zero PII, only allows `get` (never `list` scraping), and restricts public updates strictly to `elements` + `appState` + `updatedAt` only when `existing().shareMode == 'edit'`.

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST Return PERMISSION_DENIED)
1. **Shadow Field Injection**: Creating a `/workspaces/{wid}/scenes/{sid}` with extra field `isAdmin: true`.
2. **Identity Spoofing**: Creating a scene with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"`.
3. **Unverified Email Write**: Creating a workspace with `email_verified: false`.
4. **PII Cross-Read**: Reading `/users/victim_uid` as authenticated user `attacker_uid`.
5. **ID Poisoning**: Writing to `/workspaces/../../etc/passwd` or a 200-char ID string.
6. **Denial of Wallet String Overflow**: Updating scene `title` with a 5,000-character string (`> 160`).
7. **Unbounded Array Flood**: Creating a scene with `tags` containing 25 entries (`> 10`) or non-string first element.
8. **Immutable Field Mutation**: Updating `ownerId` or `createdAt` on an existing scene.
9. **Client Timestamp Forgery**: Setting `updatedAt` to a backdated timestamp instead of `request.time`.
10. **Role Self-Escalation**: Non-owner workspace member updating their own `/members/{uid}` document `role` from `"Editor"` to `"Owner"`.
11. **Public Share Enumeration**: Issuing a `list` query on `/publicShares` to scrape all shared links.
12. **Read-Only Share Tampering**: Updating `elements` on `/publicShares/{shareId}` when `existing().shareMode == "view"`.
