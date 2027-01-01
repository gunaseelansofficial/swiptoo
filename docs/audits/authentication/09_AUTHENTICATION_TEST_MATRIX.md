# 09 — Authentication Test Matrix (`AUTH-001` – `AUTH-025`)

| ID | Test Case | Status | Evidence / Notes |
| --- | --- | --- | --- |
| `AUTH-001` | Open `/login` | **FAIL (P0)** | Renders `ChooseLoginMethodPage` duplicate; self-redirects |
| `AUTH-002` | Enter valid email | **BLOCKED** | Blocked by `AUTH-001` |
| `AUTH-003` | Enter valid mobile | **BLOCKED** | Blocked by `AUTH-001` |
| `AUTH-004` | Invalid identifier | **BLOCKED** | Blocked by `AUTH-001` |
| `AUTH-005` | Select password | **FAIL (P0)** | Blocked by empty `contact` |
| `AUTH-006` | Select OTP | **FAIL (P0)** | `if (!contact) return;` |
| `AUTH-007` | Direct `/login/password` without state | **PASS (Safe redirect)** | Redirects to `/login` (loops until `AUTH-001` fixed) |
| `AUTH-008` | Admin password login | **BLOCKED** | Blocked by `AUTH-001` (backend supports it) |
| `AUTH-009` | Customer password login | **BLOCKED** | Blocked by `AUTH-001` |
| `AUTH-010` | Delivery partner login | **BLOCKED** | Blocked by `AUTH-001` |
| `AUTH-011`–`AUTH-025` | Runtime/E2E auth matrix | **NOT TESTED** | Audit-only phase; execute after Phase 01 fix |
