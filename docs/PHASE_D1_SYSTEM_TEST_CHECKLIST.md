# Phase D.1 — System Test & Stabilization Checklist

> **Goal:** Validate integration, permissions, workflows, performance and edge cases across the CRM **before** starting any new large feature work.
> **Scope:** No new features. Only QA, regression discovery, and stabilization.
> **Owner:** _____  **Started:** _____  **Target close:** _____
>
> **Status legend:** ⬜ Not started · 🟡 In progress · ✅ Pass · ❌ Fail · ⚠️ Pass with issues · ➖ N/A

---

## 0. Test Environment Setup

| # | Check | Status | Notes |
|---|---|---|---|
| 0.1 | Seeded relational dataset present (209 clients, 315 maids, 100 contracts, 145 payments, 25 replacements, 180 tasks, 301 requirements, 79 shares) | ⬜ | |
| 0.2 | 4 test users exist: `admin@`, `manager@`, `caller1@`, `caller2@kaamvali.test` (pwd `Test@1234`) | ⬜ | |
| 0.3 | `DEV_BYPASS_AUTH` / `DEV_AUTO_LOGIN` flags documented and toggleable | ⬜ | |
| 0.4 | Browser profiles / incognito windows prepared for each role | ⬜ | |

---

## 1. Role-Based Testing

For each role, log in fresh and confirm sidebar, page access, action buttons, and API behaviour match the role spec.

### 1.1 Admin
| Area | Expected | Status | Notes |
|---|---|---|---|
| Full sidebar visible (incl. Admin Settings, Revenue, Logs, Trash) | All modules | ⬜ | |
| Create / edit / delete on all entities | Allowed | ⬜ | |
| Blacklist toggle on maid & client | Allowed (trigger enforces) | ⬜ | |
| Role Permissions Manager save | Works | ⬜ | |
| Export — all profiles | Allowed | ⬜ | |
| Import (CSV) | Allowed | ⬜ | |

### 1.2 Manager Head
| Area | Expected | Status | Notes |
|---|---|---|---|
| Revenue module | Visible | ⬜ | |
| Assignment to self or callers | Allowed | ⬜ | |
| Assignment to other managers / admin | Blocked by trigger | ⬜ | |
| Import | Blocked | ⬜ | |
| Export (allowed profiles only) | Allowed | ⬜ | |
| Admin Settings | Blocked / hidden | ⬜ | |

### 1.3 Manager
| Area | Expected | Status | Notes |
|---|---|---|---|
| Sees team data scope | ⬜ | |
| Cannot edit blacklist | Blocked | ⬜ | |
| Cannot access Admin Settings | Blocked | ⬜ | |
| Export limited to permitted profiles | ⬜ | |

### 1.4 Caller
| Area | Expected | Status | Notes |
|---|---|---|---|
| Only own/assigned records visible (UI scope) | ⬜ | |
| Cannot reassign tasks to others (trigger blocks) | ⬜ | |
| Revenue hidden | ⬜ | |
| Logs hidden / restricted | ⬜ | |
| Export disabled by default | ⬜ | |
| Import disabled | ⬜ | |

---

## 2. Module Visibility Matrix

Tick if the module is **visible & functional** for that role.

| Module | Admin | Mgr Head | Manager | Caller |
|---|:--:|:--:|:--:|:--:|
| Dashboard | ⬜ | ⬜ | ⬜ | ⬜ |
| Maids | ⬜ | ⬜ | ⬜ | ⬜ |
| Clients | ⬜ | ⬜ | ⬜ | ⬜ |
| Contracts | ⬜ | ⬜ | ⬜ | ⬜ |
| Replacements | ⬜ | ⬜ | ⬜ | ⬜ |
| Revenue | ⬜ | ⬜ | ⬜ | ⬜ |
| Import/Export | ⬜ | ⬜ | ⬜ | ⬜ |
| Tasks / Reminders | ⬜ | ⬜ | ⬜ | ⬜ |
| Activity Logs | ⬜ | ⬜ | ⬜ | ⬜ |
| Admin Settings | ⬜ | ⬜ | ⬜ | ⬜ |
| Trash Bin | ⬜ | ⬜ | ⬜ | ⬜ |

---

## 3. Ownership & Cross-User Visibility

| # | Check | Status | Notes |
|---|---|---|---|
| 3.1 | `assigned_to` filter respected in lists for callers | ⬜ | |
| 3.2 | `created_by` filter on activity logs is correct | ⬜ | |
| 3.3 | Caller A cannot view Caller B's restricted client/maid | ⬜ | |
| 3.4 | Manager can view all callers under them | ⬜ | |
| 3.5 | Admin sees everything | ⬜ | |
| 3.6 | Soft-deleted (`deleted_at`) records are hidden in default queries | ⬜ | |
| 3.7 | Reassignment changes are reflected in activity log | ⬜ | |

---

## 4. Filter Engine (MaidList pilot)

Pilot: `MaidList` using `useEntityList` + `queryBuilder` + `maidsRegistry`.

| # | Check | Status | Notes |
|---|---|---|---|
| 4.1 | Multi-filter combinations (status + service + work_area + salary) return correct rows | ⬜ | |
| 4.2 | Server-side pagination works for >300 maids | ⬜ | |
| 4.3 | Sorting (name, created_at, salary, experience) ASC/DESC | ⬜ | |
| 4.4 | Search (name, phone, maid_id) | ⬜ | |
| 4.5 | Bulk selection persists across pages or resets cleanly | ⬜ | |
| 4.6 | Reset filters returns to default state | ⬜ | |
| 4.7 | Empty state shows when no results | ⬜ | |
| 4.8 | URL/state survives refresh (if applicable) | ⬜ | |
| 4.9 | `deleted_at IS NULL` always applied | ⬜ | |

---

## 5. End-to-End Contract Workflow

**Flow:** Client → Requirement → Match → Share → Contract → Payment → Replacement → Revenue → Logs

| Step | Check | Status | Notes |
|---|---|---|---|
| 5.1 | Create client (wizard) | ⬜ | |
| 5.2 | Add requirement | ⬜ | |
| 5.3 | Run Match Engine — results scored | ⬜ | |
| 5.4 | Share profile → entry in `profile_shares` | ⬜ | |
| 5.5 | Mark share as Hired → `sync_contract_side_effects` updates requirement + maid counters | ⬜ | |
| 5.6 | Create Contract → side-effects fire (requirement matched, client enrolled) | ⬜ | |
| 5.7 | Add payment → contract_payments row, total reduces pending | ⬜ | |
| 5.8 | Set `fee_received = true` → auto revenue_entry inserted | ⬜ | |
| 5.9 | Raise Replacement → `replacement_requests` open | ⬜ | |
| 5.10 | Complete replacement → counters update, logs written | ⬜ | |
| 5.11 | Activity log has entries for each step | ⬜ | |
| 5.12 | Dashboard aggregates reflect new contract & revenue | ⬜ | |

---

## 6. Export Testing

| # | Check | Status | Notes |
|---|---|---|---|
| 6.1 | Role restrictions enforced (caller cannot export) | ⬜ | |
| 6.2 | Profile restrictions: only allowed profiles selectable | ⬜ | |
| 6.3 | Async export job creates `export_jobs` row | ⬜ | |
| 6.4 | `process-export` edge function completes & writes file to `exports` bucket | ⬜ | |
| 6.5 | Signed URL works & expires correctly | ⬜ | |
| 6.6 | Large dataset (>300 maids) export under target time | ⬜ | |
| 6.7 | Excel column order matches profile config | ⬜ | |
| 6.8 | Import history & export history pages render | ⬜ | |

---

## 7. Performance Testing

Record timings (network tab + Lighthouse).

| # | Check | Target | Actual | Status |
|---|---|---|---|---|
| 7.1 | MaidList first page load (50 rows) | <800 ms | | ⬜ |
| 7.2 | MaidList page change | <500 ms | | ⬜ |
| 7.3 | Multi-filter query (3+ filters) | <900 ms | | ⬜ |
| 7.4 | Dashboard initial load (all aggregates) | <2.5 s | | ⬜ |
| 7.5 | Export of 300 rows | <15 s | | ⬜ |
| 7.6 | Match engine for 1 requirement | <1.5 s | | ⬜ |
| 7.7 | Index usage verified via `EXPLAIN` on hot queries | — | | ⬜ |

---

## 8. Edge Cases

| # | Case | Expected | Status | Notes |
|---|---|---|---|---|
| 8.1 | Soft-deleted maid hidden everywhere | ⬜ | |
| 8.2 | Soft-deleted client not in match results | ⬜ | |
| 8.3 | Restoring from Trash brings record back fully | ⬜ | |
| 8.4 | Duplicate phone on create → DuplicateDetectedDialog | ⬜ | |
| 8.5 | Invalid status value rejected | ⬜ | |
| 8.6 | Orphaned share (deleted maid) handled gracefully | ⬜ | |
| 8.7 | Contract with no payments → pending = total | ⬜ | |
| 8.8 | Replacement without active contract → blocked or flagged | ⬜ | |
| 8.9 | Empty arrays (`services`, `languages`) don't crash UI | ⬜ | |
| 8.10 | Null `work_area` / `location` filtered correctly | ⬜ | |

---

## 9. Mobile Responsiveness Audit

Test at 375×812 and 414×896.

| Screen | Check | Status | Notes |
|---|---|---|---|
| Maid profile | Hero + sections stack, photos not clipped | ⬜ | |
| Client profile | Tabs scrollable, KV blocks readable | ⬜ | |
| Filters / Condition Builder | Usable, no horizontal overflow | ⬜ | |
| MaidList / ClientList table | Horizontal scroll or card mode | ⬜ | |
| Import / Export pages | Buttons & dropzones reachable | ⬜ | |
| Dashboard cards & charts | Cards stack, charts resize | ⬜ | |
| Sidebar / nav | Drawer behavior works | ⬜ | |
| Dialogs (Contract, Share, Blacklist) | Fit viewport, scroll inside | ⬜ | |

---

## 10. Known Technical Debt Tracker

| # | Item | Area | Severity | Owner | Target |
|---|---|---|---|---|---|
| TD-01 | Temporary **client-side filters** still present in Clients / Contracts / Replacements (only MaidList migrated) | Filter engine | High | | Phase C.2 |
| TD-02 | `DEV_BYPASS_AUTH` + `DEV_AUTO_LOGIN` constants in `ProtectedRoute.tsx`, `Login.tsx`, `useAuth.tsx` | Auth | High (must remove before prod) | | Pre-launch |
| TD-03 | `useUserRole` falls back to `"admin"` when no session — masking permission bugs | Auth | High | | Pre-launch |
| TD-04 | RLS on most business tables is `USING (true)` for `authenticated` — no row-level scoping yet | Security / RLS | Critical | | Phase D.2 |
| TD-05 | `activity_logs` insert allowed to any authenticated user with no validation | Security | Medium | | Phase D.2 |
| TD-06 | Export bucket signed URLs not yet rotated / expiry not standardized | Storage | Medium | | Phase D.2 |
| TD-07 | PII masking (phone, Aadhaar, email) not enforced for non-admin roles | Privacy | High | | Phase D.2 |
| TD-08 | No saved views / nested AND-OR groups (deferred from Phase C.1) | Filter engine | Medium | | Phase C.3 |
| TD-09 | No virtualization on long lists | Performance | Medium | | Phase C.3 |
| TD-10 | Unified DataTable component not built — each list still custom | Architecture | Medium | | Phase C.3 |
| TD-11 | Dashboard queries still fetch full tables then aggregate client-side | Performance | Medium | | Phase D.3 |
| TD-12 | `auth.users` FK relationships missing on several tables (`assigned_to_user_id`, etc.) | Data integrity | Low | | Phase D.2 |
| TD-13 | Edge function `admin-users` accepts `x-dev-bypass` header | Security | High | | Pre-launch |
| TD-14 | No automated tests beyond a single Vitest example | Quality | Medium | | Ongoing |

---

## 11. Exit Criteria for Phase D.1

Phase D.1 is **complete** when:

- [ ] All ✅ in sections 1–9 (or ⚠️ with logged tickets)
- [ ] Every ❌ has a tracked issue with owner + target phase
- [ ] Tech-debt tracker (section 10) has owners and dates on **Critical/High** items
- [ ] No regressions reported on MaidList pilot for 1 working day
- [ ] Sign-off recorded below

**Sign-off:** _______________  **Date:** _______________
