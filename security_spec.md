# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Integrity**: Every reservation document in `/reservations/{reservationId}` MUST bind `ownerUid == request.auth.uid` and `ownerEmail == request.auth.token.email` upon creation, and `ownerUid`, `ownerEmail`, `reference`, and `createdAt` remain immutable afterwards.
2. **Verified Users Only**: All writes and authenticated reads require `request.auth != null && request.auth.token.email_verified == true`.
3. **Initial State Enforcement**: Collaborator-created reservations MUST start with `status == 'en_attente'`, `adminVerified == false`, and must NOT include `verifiedByEmail`.
4. **Tiered Update Permissions**: Collaborators may only cancel their own `'en_attente'` reservation (`status: 'en_attente' -> 'annulee'`) via `affectedKeys().hasOnly(['status', 'updatedAt'])`. Only `isAdmin()` may advance kitchen statuses or mark `adminVerified == true`.
5. **PII Isolation & Query Scopes**: Non-admin users can only `get` or `list` reservations where `resource.data.ownerUid == request.auth.uid`. Blanket `list` queries are rejected by rules.
6. **Strict Schema & Bounds**: Every document enforces `hasAll` + `hasOnly`, bounded strings/arrays (`dishIds.size() <= 15`, `allergens.size() <= 10`), valid document IDs (`isValidId`), and `request.time` server timestamps.
7. **Admin Privilege Protection**: `/admins/{uid}` is read-only for the matching `uid` and strictly non-writable from client SDKs; admin bootstrap email (`ikniang30@gmail.com`) requires `email_verified == true`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated reservation create**: `request.auth == null` -> DENIED.
2. **Unverified email spoofing admin**: `email: 'ikniang30@gmail.com', email_verified: false` -> DENIED.
3. **Owner UID spoofing**: `ownerUid: 'other-user-uid'` while signed in as `user-a` -> DENIED.
4. **Ghost / shadow field injection**: Extra key `isAdminOverride: true` in reservation payload -> DENIED by `hasOnly(...)`.
5. **Pre-verified reservation on create**: Collaborator creates reservation with `adminVerified: true` -> DENIED.
6. **Initial status skip on create**: Collaborator creates reservation with `status: 'servie'` -> DENIED.
7. **Client-forged timestamp**: `createdAt` or `updatedAt` != `request.time` -> DENIED.
8. **Invalid path ID poisoning**: `reservationId` containing spaces or `>128` chars -> DENIED by `isValidId`.
9. **Blanket list scraping**: Non-admin executes `getDocs(collection(db, 'reservations'))` without `where('ownerUid', '==', uid)` -> DENIED.
10. **Non-admin reads another user's PII**: User B calls `getDoc` on User A's reservation -> DENIED.
11. **Non-admin modifies `adminVerified` or `status: 'prete'` on update**: -> DENIED.
12. **Self-promotion in `/admins/{uid}`**: Authenticated user attempts `setDoc(doc(db, 'admins', uid), { role: 'admin' })` -> DENIED.
