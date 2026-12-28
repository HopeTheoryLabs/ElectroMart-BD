# ElectroMartBD Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Catch-All**: All unmatched paths under `/databases/{database}/documents` deny reads and writes.
2. **PII Isolation**: `/users/{userId}` and `/orders/{orderId}` contain email, phone, and street address. Only `isOwner(userId)` / `resource.data.ownerId == request.auth.uid` or verified `isAdmin()` may read them. No blanket `isSignedIn()` reads exist.
3. **Identity Integrity**: Every write to `/users/{userId}`, `/orders/{orderId}`, and `/savedBoms/{bomId}` enforces `uid == request.auth.uid` / `ownerId == request.auth.uid` and `request.auth.token.email_verified == true`.
4. **Immutable Ownership & Timestamps**: `createdAt`, `uid`, `ownerId`, and `orderNumber` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Terminal State Locking**: Orders in `delivered` or `cancelled` status cannot be modified by non-admin users. Customers may only transition their own `pending` order to `cancelled` using an explicit `affectedKeys().hasOnly(['status', 'updatedAt'])` action gate.
6. **Strict Schema & Bounds**: Every string enforces `.size()` limits matching `firebase-blueprint.json`; every array enforces `.size() <= 50` plus first-element type validation; `hasOnly(...)` blocks shadow fields.
7. **Secure List Queries**: Every `allow list` rule evaluates `resource.data.ownerId == request.auth.uid || isAdmin()`.

## 2. The Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Order Create**: `ownerId: "victim-uid"` when signed in as `"attacker-uid"`. -> DENIED.
2. **Shadow Field Injection on User Create**: Including `isAdmin: true` or `role: "admin"` in `/users/{uid}`. -> DENIED (`hasOnly`).
3. **Unverified Email Spoofing**: Request claiming admin email with `email_verified: false`. -> DENIED.
4. **PII Blanket Read on `/users/{otherUid}`**: Authenticated user reading another customer's profile. -> DENIED.
5. **PII Blanket Read on `/orders/{otherOrderId}`**: Authenticated user reading another customer's address/phone. -> DENIED.
6. **Unscoped List Query on `/orders`**: Authenticated user running `collection(db, 'orders')` without `where('ownerId', '==', uid)`. -> DENIED.
7. **State Shortcutting on Order Create**: Creating an order with `status: "delivered"` instead of `"pending"`. -> DENIED.
8. **State Shortcutting on Order Update**: Customer changing order status from `"pending"` to `"confirmed"` or modifying `grandTotal`. -> DENIED.
9. **Terminal State Violation**: Customer updating a `"cancelled"` or `"delivered"` order back to `"pending"`. -> DENIED.
10. **Path Variable ID Poisoning**: Creating `/orders/invalid$id..with..spaces` or >128 char ID. -> DENIED (`isValidId`).
11. **Value Poisoning / Denial of Wallet**: Injecting 100KB `address` string or 500-item `cartEntries` array. -> DENIED (`.size()` checks).
12. **Client Timestamp Forgery**: Setting `createdAt` or `updatedAt` to a past/future timestamp instead of `serverTimestamp()` (`request.time`). -> DENIED.
