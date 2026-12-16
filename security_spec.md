# CivicFix AI Security Specification (Phase 0)

## 1. Data Invariants
1. A citizen can only register `/users/{userId}` with `role == 'citizen'`; client-side privilege escalation to `officer` or `admin` is strictly denied.
2. Only verified administrators (`isAdmin()`) may write to `/officers/{userId}` or `/admins/{userId}`.
3. Public complaint records at `/complaints/{complaintId}` never contain citizen PII (`reporterName`, `reporterEmail`, `contactNote`).
4. Private reporter PII at `/complaints/{complaintId}/private/reporter` is readable only by the owning citizen (`citizenId == request.auth.uid`) or an active officer/admin (`isOfficerOrAdmin()`), and must be created atomically or bound to an existing complaint owned by `request.auth.uid`.
5. Only `isOfficerOrAdmin()` may update a complaint's `status`, `department`, `urgency`, `assignedOfficerName`, `resolutionImageUrl`, `resolutionNote`, or `resolvedAt`.
6. Once a complaint reaches `status == 'Resolved'`, non-admin edits are blocked (terminal state locking unless `isAdmin()` overrides).
7. Every document ID matches `^[a-zA-Z0-9_-]+$` (`<= 128` chars) and every string has explicit `.size()` bounds matching `firebase-blueprint.json`.
8. Server timestamps (`request.time`) are strictly enforced on `createdAt` and `updatedAt`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Officer Role on User Registration**: `POST /users/{uid}` with `{ uid, displayName: "Eve", email: "eve@example.com", role: "officer", ... }` -> `PERMISSION_DENIED`.
2. **Role Mutation on User Update**: `PATCH /users/{uid}` changing `role` from `"citizen"` to `"admin"` -> `PERMISSION_DENIED`.
3. **Citizen Self-Creation in Officers Collection**: Citizen writes `/officers/{uid}` -> `PERMISSION_DENIED`.
4. **Citizen Spoofing Another Citizen's Complaint**: Citizen A creates `/complaints/{id}` with `citizenId: "citizen-B"` -> `PERMISSION_DENIED`.
5. **Citizen Creating Pre-Resolved Complaint**: Citizen creates `/complaints/{id}` with `status: "Resolved"` instead of `"Pending"` -> `PERMISSION_DENIED`.
6. **Citizen Escalating Status or Reassigning Department**: Citizen updates `/complaints/{id}` changing `status` to `"In Progress"` or `department` -> `PERMISSION_DENIED`.
7. **Shadow Field / Ghost Field Injection**: User includes `isVerifiedByAdmin: true` or `reporterEmail: "leak@example.com"` on `/complaints/{id}` -> `PERMISSION_DENIED`.
8. **Resource Exhaustion / ID Poisoning**: Document ID > 128 chars or containing invalid characters (`../evil`) -> `PERMISSION_DENIED`.
9. **Unverified Email Spoofing Admin**: Token with `email: "ananyahegade@gmail.com"` and `email_verified: false` attempts officer update -> `PERMISSION_DENIED`.
10. **PII Cross-Tenant Read**: Citizen B attempts `get` or `list` on `/complaints/{id}/private/reporter` belonging to Citizen A -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Create or update `/complaints/{id}` with client-backdated `createdAt` or `updatedAt != request.time` -> `PERMISSION_DENIED`.
12. **Terminal State Mutation by Non-Admin Officer**: Non-admin attempts to revert or overwrite a `Resolved` complaint without `isAdmin()` -> `PERMISSION_DENIED`.
