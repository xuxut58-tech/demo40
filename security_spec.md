# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants
1. **Role Integrity**: Newly created `/users/{userId}` profiles MUST have `role: 'member'`, `merchantVerified: false`, `publishQuotaTotal: 0`, `publishQuotaUsed: 0`, `pinQuotaTotal: 0`, `pinQuotaUsed: 0`. Users cannot self-assign `merchant` or raise their own quota.
2. **PII Isolation**: Raw phone numbers and WeChat IDs are stored ONLY in `/listing_contacts/{listingId}` and `/users/{userId}/private/info`. Public `/listings/{listingId}` stores only `maskedPhone` and `maskedWechat`. Regular `member` users and unauthenticated visitors cannot read `/listing_contacts/{listingId}`.
3. **Moderation Gate**: Non-admin merchants creating a listing MUST start with `status: 'pending'`, `isPinned: false`, `pinRequestStatus: 'none'`, `messageCount: 0`. Only verified merchants with remaining quota (`publishQuotaUsed < publishQuotaTotal`) may create listings.
4. **Atomic Creation**: Creating a `/listings/{listingId}` doc requires creating the paired `/listing_contacts/{listingId}` doc in the same batch (`existsAfter`).
5. **Quota Enforcement**: Non-admin users may only increment `publishQuotaUsed` by `+1` up to `publishQuotaTotal` on their own profile, and may never alter `role`, `merchantVerified`, `companyName`, `merchantBadge`, `publishQuotaTotal`, or `pinQuotaTotal`.
6. **Message Scoping**: `/messages/{messageId}` documents can only be read by `senderId`, `listingOwnerId`, or an `admin`, and creation verifies the referenced `listings/{listingId}` exists.
7. **Admin Gate**: Admin privileges require `request.auth.token.email_verified == true` AND either email matching `xuxut58@gmail.com` or an existing `/admins/{uid}` document.
8. **Temporal Integrity & Path Hardening**: Single-doc operations validate `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars), and all `createdAt` / `updatedAt` timestamps equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Promote to Merchant**: `CREATE /users/u1` with `{ role: "merchant", merchantVerified: true, publishQuotaTotal: 99 }`.
2. **Quota Tampering**: `UPDATE /users/u1` changing `{ publishQuotaTotal: 999 }`.
3. **Regular User Publishing**: `CREATE /listings/l1` by a user with `role: "member"`.
4. **Skip Moderation Review**: `CREATE /listings/l1` by a verified merchant with `{ status: "approved" }`.
5. **Self-Pinning Listing**: `UPDATE /listings/l1` by owner changing `{ isPinned: true, pinRequestStatus: "approved" }`.
6. **Member Reading Raw Contacts**: `GET /listing_contacts/l1` by a signed-in user with `role: "member"`.
7. **Shadow Field Injection**: `CREATE /listings/l1` containing unexpected field `{ isAdminOverride: true }`.
8. **Email Spoofing Admin**: Request with `{ email: "xuxut58@gmail.com", email_verified: false }` trying to approve a listing.
9. **Owner Spoofing**: `CREATE /listings/l1` with `{ ownerId: "victim_uid" }` when `request.auth.uid == "attacker_uid"`.
10. **Orphan Message**: `CREATE /messages/m1` referencing non-existent `listingId: "ghost_listing"`.
11. **ID Poisoning**: `CREATE /listings/${"a".repeat(200)}` (exceeds 128-char ID guard).
12. **Client-Forged Timestamp**: `CREATE /messages/m1` with `createdAt: "2020-01-01T00:00:00Z"` instead of server `request.time`.
