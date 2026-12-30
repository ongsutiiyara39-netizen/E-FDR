# Security Specification — E-FDR SERVICE (ETS FIEF DES ROIS)

## 1. Data Invariants
1. **Strict Accountant Allowlist**: Only a verified Google identity with `request.auth.token.email == 'ongsutiiyara39@gmail.com'` AND `request.auth.token.email_verified == true` may read or write `invoices`, `invoices/{id}/history`, `invoice_payments`, `cash_entries`, `cash_exits`, `cash_closings`, `accounting_settings`, `audit_logs`, and `counters/invoices_*`.
2. **No Automatic Invoice From Client**: Public visitors may create `orders` and `order_tracking` (strictly with `status == 'recue'`), `contact_messages` (with `status == 'nouveau'`), `training_registrations` (with `status == 'recue'`), and `testimonials` (with `approved == false`). They can NEVER create, read, update, or delete invoices, quotes, payments, or cash records.
3. **PII Isolation (Split Collection)**: Full client orders containing phone/email/attachments live in `/orders/{orderId}` (readable only by authenticated staff or accountant). Public order status lookup uses `/order_tracking/{refCode}` keyed by exact reference code with NO PII and NO `list` access.
4. **Immutable Issued Accounting Records**: Issued invoices, invoice history entries, invoice payments, cash entries, cash exits, cash closings, and audit logs cannot be silently deleted. Only `brouillon` invoices may be deleted by the accountant. Corrections require explicit history records or correction entries with mandatory reasons.
5. **Admin / Accounting Separation**: Staff listed in `/staff_roles/{email}` can manage public content, orders, formations, and quotes according to permissions, but NEVER gain automatic access to private accounting collections (`invoices`, `cash_entries`, `cash_exits`, `cash_closings`).
6. **Temporal & Volumetric Integrity**: All `createdAt`/`updatedAt` timestamps are enforced via `request.time`. Every string and array is strictly bounded with `.size()` checks matching `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Rejected Payloads
1. Unauthenticated `list` on `/invoices` → PERMISSION_DENIED
2. Other verified Google account (`attacker@gmail.com`) `read` on `/invoices` → PERMISSION_DENIED
3. Spoofed unverified email (`email: 'ongsutiiyara39@gmail.com'`, `email_verified: false`) `read` on `/cash_entries` → PERMISSION_DENIED
4. Admin (`staff_roles` member, NOT accountant) `create` on `/invoices` → PERMISSION_DENIED
5. Public visitor `create` on `/orders` with `status: 'en_cours'` → PERMISSION_DENIED
6. Public visitor `list` on `/orders` or `/order_tracking` → PERMISSION_DENIED
7. Public visitor `create` on `/testimonials` with `approved: true` → PERMISSION_DENIED
8. Accountant `delete` on issued invoice (`status: 'emise'`) → PERMISSION_DENIED
9. Accountant `delete` on `/cash_entries/{id}` or `/audit_logs/{id}` → PERMISSION_DENIED
10. Any client `create` on `/orders` with extra shadow field (`isPaid: true`) → PERMISSION_DENIED
11. Resource poisoning with oversized doc ID (>128 chars or invalid chars) → PERMISSION_DENIED
12. Value poisoning on `/invoices` (`total: -500` or string > maxLength) → PERMISSION_DENIED
