# Kaamvali CRM — Complete Technical Handover Document

> Purpose: a stack-agnostic, rebuild-grade specification of the entire application.
> Current stack: React 18 + Vite + TypeScript + Tailwind + shadcn/ui (frontend), Supabase/PostgreSQL + Deno Edge Functions (backend).
> This document is written so the same system can be rebuilt in any stack (e.g. PHP + MySQL + Blade/Vue).

---

## Table of contents

1. [System overview](#1-system-overview)
2. [Feature list by module](#2-feature-list-by-module)
3. [Page inventory & routing](#3-page-inventory--routing)
4. [Roles, permissions & authentication](#4-roles-permissions--authentication)
5. [Database documentation](#5-database-documentation)
6. [ER diagram](#6-er-diagram)
7. [Database functions & triggers (server-side business logic)](#7-database-functions--triggers-server-side-business-logic)
8. [Business workflows step by step](#8-business-workflows-step-by-step)
9. [Matching engine specification](#9-matching-engine-specification)
10. [API surface (edge functions + data access)](#10-api-surface-edge-functions--data-access)
11. [External integrations](#11-external-integrations)
12. [Background jobs, cron & automations](#12-background-jobs-cron--automations)
13. [File storage](#13-file-storage)
14. [Frontend architecture & shared components](#14-frontend-architecture--shared-components)
15. [Migration notes for a PHP + MySQL rebuild](#15-migration-notes-for-a-php--mysql-rebuild)
16. [Known gaps, dead code & loopholes](#16-known-gaps-dead-code--loopholes)

---

## 1. System overview

Kaamvali CRM is an operations system for a domestic-staffing agency (Mumbai market). It manages the full lifecycle:

```
Maid sourcing → Maid registration → Client lead capture → Requirement capture
   → Match engine → Profile sharing (internal + public link) → Trial
   → Contract → Payment collection → Replacements → Renewal
```

Cross-cutting subsystems: master/global vocabulary data (admin-managed), audit trail with mandatory change reasons, activity logging, task & reminder automation, bulk import/export, role-based access, AI assistant ("Genie"), analytics dashboard.

**Key architectural principles in the current build (worth preserving):**

- **No hardcoded dropdown values.** Every vocabulary (services, skills, religions, communities, cuisines, dishes, work types, lead sources, pipeline stages, reasons, salary presets, locations) lives in its own DB table with `is_active`, `sort_order`, and protection flags (`is_system`, `is_locked`, `is_default`).
- **Service-first hierarchy.** A maid/requirement picks services → skills are scoped per service → cook service unlocks cuisine/dish sub-vocabulary.
- **Single source of truth for edits.** All field edits route through an "edit engine" that diffs old vs new, writes only changed columns, and writes one audit row per changed field with a mandatory reason.
- **Soft delete + trash.** `maids` and `clients` use `deleted_at`; every query filters `deleted_at IS NULL`.
- **Snapshotting for public shares.** A public share link freezes visibility rules, CTA config and tracking IDs at creation time so later admin setting changes never retroactively leak data.

**Approximate seeded data volume (dev):** 300 maids, 350 clients, 350 requirements, 51 public tables.

---

## 2. Feature list by module

### 2.1 Maid module
- 5-step registration wizard (Identity → Service & Salary → Availability → More Details → Documents), gated by a document-readiness confirmation dialog.
- Realtime duplicate detection on phone and Aadhaar, cross-checked against both maids and clients.
- **Couple registration**: one maid record represents two workers (`worker_type = 'couple'`), with a mirrored "Worker B" form writing to `partner_*` columns; independent services/skills per partner, shared work type/hours/salary/area.
- Per-service skills (hierarchical, admin-extensible), cook details (diet type, cuisines, best dishes).
- Salary min/max expectation, current salary, negotiability, joining urgency.
- Availability lifecycle state machine with auto follow-up date computation and automatic history logging.
- Additional contacts (max 5 per maid, one primary backup).
- Document upload (photo, Aadhaar front/back, extras) to private storage.
- Blacklist (admin-only, reason mandatory).
- Soft delete + 30-day trash bin.
- Profile completion percentage.
- Counters: `times_shared`, `times_shortlisted`, `times_hired`.

### 2.2 Client module
- 4-step client wizard (Basic Info → Requirements → Lead Qualification → Special Dates); the client row is created immediately after step 1 so an id exists for requirements.
- Multiple requirements per client (max 10), each independently tracked.
- Structured hiring address per requirement (flat/building/landmark/area/city/state/pincode) with copy-from-previous-requirement and copy-from-client-profile helpers.
- Maid preferences per requirement (age range, religion, community, locations, experience, notes) stored inside the requirement's `skills._preferences` object.
- Lead qualification: lead type, lead source + detail, readiness to pay, offer amount, lead score.
- Pipeline stage per requirement with mandatory reason capture for `lost` and `hold` stages.
- Special dates (DOB, anniversary, arbitrary named dates) for relationship marketing.
- Blacklist, soft delete + trash, profile completion.

### 2.3 Match engine
- Hard filters (service, working hours, work type, location overlap) + configurable exclusion rules (rejected within N days, already shared, previously worked, blacklisted).
- Weighted soft scoring across location/skills/salary/experience/language + worker-type boost.
- Actions from results: shortlist, share, add note, WhatsApp share.

### 2.4 Sharing module
- **Internal pipeline** (`profile_shares`): `shared → shortlisted → trial → hired | rejected`, mandatory reason on every transition, full `status_history` JSON, trial scheduling with auto end-date.
- **Public link** (`maid_profile_shares`): random token + human-readable slug, expiry, revoke, field-level visibility snapshot, hard PII blocklist, view counting with hashed IP, branded expired/revoked/disabled states, WhatsApp/Call CTAs, optional PDF.
- Auto-created 24h follow-up task on every share.

### 2.5 Contract module
- Contract templates seeding trial days, duration, replacements allowed, fee type, terms.
- Trial-first UX: commercial terms hidden until trial completed.
- One active contract per requirement (DB-enforced partial unique index).
- Renewal (extend same maid) and replacement (new maid) creating a linked contract via `renewal_of`.
- Cancellation with reason, optional requirement reopen.
- Independent payment ledger (`contract_payments`) with mode, transaction id, screenshot; derived unpaid/partial/paid status.
- Automatic revenue entry when fee is marked received.

### 2.6 Replacement module
- `replacement_requests` workflow: `open → searching → profile_sent → trial → maid_assigned → closed`, with timeline JSON.
- In-page match search to assign a new maid; assignment closes the request, updates the requirement, writes a `client_replacements` audit row, increments contract replacements used.
- `client_replacements` also supports manual retrospective logging with satisfaction rating and cost impact.

### 2.7 Tasks & reminders
- 6 rule-based auto-generated task categories (computed live, not stored): stale client, profile sent no response, trial stalling, replacement open, renewal window, payment pending.
- Manual tasks via a 5-step dialog with role-gated assignment.
- Server cron: due-reminder dispatch (race-safe claim), overdue marking, 2-hour escalation, all logged to `reminder_logs`.
- Calendar view and notification bell.

### 2.8 Admin & master data
- Grouped sidebar settings console: Company (branding, settings), Data & Fields (options, suggestions, global modules, form pack, reasons), Workflow (pipeline stages, profile templates, export fields), Access (users, role permissions), Help (documentation).
- CRUD for every vocabulary table with system-row protection (cannot delete `is_system`, cannot rename `is_locked`).
- Field suggestion inbox: unrecognized values from imports queue for admin approval instead of auto-creating.
- Rename propagation: renaming a master value updates dependent records.

### 2.9 Data portability
- Excel export (client-side, immediate) and async CSV export jobs (edge function → storage → downloadable URL) with per-role export profiles.
- CSV/Excel import wizards for maids and clients with field mapping, duplicate mode selection, global-vocabulary resolution and suggestion logging.

### 2.10 Analytics & AI
- Dashboard with Overview / Client / Maid / Insights tabs, date-range filters, KPI cards, revenue tiles, demand charts.
- Explorer: cross-entity condition-builder filtering, saved views, column preferences, chart view.
- Genie AI assistant: chat with tool-calling over CRM data, returns *proposed actions* the user must confirm — never writes autonomously.
- Activity logs, change logs, message logs, QA center, reminders activity.

---

## 3. Page inventory & routing

Router: `react-router-dom`, config in `src/App.tsx`. 27 mounted routes.

| Page (file) | Route | Auth | Role restriction | Purpose | Main tables |
|---|---|---|---|---|---|
| `Login.tsx` | `/login` | public | — | Email/password sign-in + sign-up tabs | auth users, `profiles` |
| `PendingApproval.tsx` | `/pending` | public | — | Shown when `profiles.status` is pending/suspended | — |
| `PublicMaidProfile.tsx` | `/share/maid/:id` | public | — | Legacy read-only maid share view | `company_settings`, `maids` |
| `PublicClientProfile.tsx` | `/share/client/:id` | public | — | Legacy read-only client share view | `clients`, `company_settings` |
| `PublicShareProfile.tsx` | `/p/:handle` | public | — | Tokenised public maid profile (via edge function) | `maid_profile_shares` |
| `Dashboard.tsx` | `/` | yes | — | Analytics hub, 4 tabs + date filters | `clients`, `client_requirements`, `maids`, `contracts`, `contract_payments`, `pipeline_stages`, `replacement_requests`, `profile_shares` |
| `Register.tsx` | `/register` | yes | — | Maid registration wizard (single + couple) | `maids`, `clients` |
| `MaidList.tsx` | `/maids` | yes | — | Maid roster, filters, bulk WhatsApp, delete | `maids`, `company_settings` |
| `MaidProfile.tsx` | `/maid/:id` | yes | — | Maid detail/edit, contacts, availability, shares, blacklist, change log | `maids`, `clients`, `client_replacements` |
| `Clients.tsx` | `/clients` | yes | — | Client list + registration wizard + pipeline | `clients`, `client_requirements`, `pipeline_stages`, `company_settings` |
| `ClientProfile.tsx` | `/client/:id` | yes | — | Client detail, requirements, contracts, replacements, shares | `clients`, `maids`, `contracts`, `client_replacements`, `replacement_requests` |
| `MatchEnginePage.tsx` | `/match-engine` | yes | — | Requirement ↔ maid matching UI | `clients`, `client_requirements`, `maids`, `profile_shares` |
| `Contracts.tsx` | `/contracts` | yes | — | Contract list/filters | `contracts` |
| `ContractProfile.tsx` | `/contract/:id` | yes | — | Contract detail/edit + change log + payments | `contracts`, `contract_payments` |
| `Replacements.tsx` | `/replacements` | yes | — | Replacement request board & assignment | `replacement_requests`, `client_replacements`, `contracts`, `maids`, `clients`, `revenue_entries` |
| `Tasks.tsx` | `/tasks` | yes | — | Task board + calendar | `manual_tasks` (+ derived rules) |
| `Explorer.tsx` | `/explorer` | yes | — | Cross-entity filtering/reporting | `clients`, `maids`, `contracts`, `client_requirements`, `pipeline_stages` |
| `ChatAssistant.tsx` | `/chat` | yes | — | Genie AI assistant | via `genie-chat` function |
| `Profile.tsx` | `/profile` | yes | — | Current user account settings | `profiles` |
| `ImportExport.tsx` | `/upload`, `/import-export` | yes | admin, manager_head, manager | Export hub + job history | `export_jobs`, `maids`, `clients`, `client_requirements` |
| `MaidImport.tsx` | `/import/maids` | yes | admin, manager_head, manager | CSV import wizard for maids | `maids`, `field_suggestions`, `import_logs` |
| `ClientImport.tsx` | `/import/clients` | yes | admin, manager_head, manager | CSV import wizard for clients | `clients`, `client_requirements` |
| `AdminSettings.tsx` | `/admin/settings` | yes | (UI-gated) | Master data, branding, users, permissions, templates | ~15 vocabulary tables + `company_settings`, `knowledge_base`, `whatsapp_templates` |
| `ActivityLogs.tsx` | `/admin/logs` | yes | (UI-gated) | Audit + activity trail viewer | `change_logs`, `activity_logs` |
| `MessageLogs.tsx` | `/admin/messages` | yes | (UI-gated) | WhatsApp/message history | `message_logs` |
| `TrashBin.tsx` | `/admin/trash` | yes | (UI-gated) | Restore / permanently delete soft-deleted records | `maids`, `clients` |
| `RemindersActivity.tsx` | `/admin/reminders` | yes | (UI-gated) | Reminder logs + manual cron trigger | `reminder_logs`, `manual_tasks`, `profiles` |
| `QACenter.tsx` | `/qa-center` | yes | **admin only** | QA issue tracking + revenue verification | `qa_issues`, `revenue_entries`, `contracts` |
| `NotFound.tsx` | `*` | public | — | 404 | — |

**Dynamic routes:** `/maid/:id`, `/client/:id`, `/contract/:id`, `/share/maid/:id`, `/share/client/:id`, `/p/:handle`.

**Unrouted/dead files:** `src/pages/Index.tsx`, `src/pages/BulkUpload.tsx`.

---

## 4. Roles, permissions & authentication

### 4.1 Roles

Stored in `profiles.role` (text). Four roles:

| Role | Capabilities |
|---|---|
| `admin` | Everything: user management, master data, blacklist, QA center, revenue, import/export, delete/purge |
| `manager_head` | Operations + export + import screens; can assign tasks to self and callers |
| `manager` | Operations + export + import screens; can assign tasks to self and callers |
| `caller` | Day-to-day sourcing/calling; no import/export by default; can assign tasks only to self |

Per-role toggles live in `role_permissions` (`can_import`, `can_export`, `allowed_profile_ids` — empty array means all export profiles allowed).

Enforced in three layers:
1. **Route level** — `ProtectedRoute` (session + `profiles.status`) and `RoleGuard` (role allowlist, redirects to `/`).
2. **UI level** — `useUserRole()` / `usePermissions()` hide actions.
3. **Database level** — RLS policies + `is_admin(uuid)` security-definer function; blacklist columns are protected by a trigger that rejects non-admin modification; task assignment is validated by a trigger.

> ⚠️ Rebuild note: today most RLS policies are "any authenticated user" for operational tables. A PHP rebuild should implement the *intended* role matrix in a server-side authorization layer, not just the UI.

### 4.2 Authentication & sessions

- Email + password via Supabase Auth (`auth.users`). Signup creates a `profiles` row automatically via the `handle_new_user` trigger.
- New users land in `profiles.status = 'pending'` and are redirected to `/pending` until an admin approves them (`status = 'active'`); `suspended` also blocks access.
- Session stored in `localStorage`, auto-refreshing JWT. A client-side **24-hour maximum session age** is enforced: `session_start` timestamp in localStorage, checked on auth events and every 60 s; exceeding it forces sign-out.
- `DEV_BYPASS_AUTH` flags exist in `ProtectedRoute.tsx` / `useAuth.tsx` for local development (currently `false`).
- Every API call carries the user JWT; edge functions verify it and, where relevant, re-check the admin role.

**Equivalent in PHP:** sessions or JWT with a `users` table, `status` enum (`pending|active|suspended`), role column, middleware for route protection, and a 24-hour absolute session lifetime.

---

## 5. Database documentation

PostgreSQL, schema `public`, 51 tables. Conventions:

- Primary keys: `uuid` with `gen_random_uuid()` default (use `CHAR(36)`/`BINARY(16)` UUIDs in MySQL).
- Timestamps: `timestamptz` `created_at` / `updated_at`, `updated_at` maintained by the `update_updated_at_column()` trigger.
- Arrays (`text[]`) are used for multi-values (services, languages, pref_locations…). **In MySQL, model these as JSON columns or child tables.**
- `jsonb` is used for structured sub-documents (`skills`, `cook_details`, `documents`, `special_dates`, `timeline`, `status_history`, `visibility_snapshot`…). **In MySQL use `JSON`.**
- Vocabulary tables share the shape: `id, name, is_active, sort_order, created_at, is_system, is_locked, is_default`.
