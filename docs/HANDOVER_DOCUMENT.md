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

### Full table reference

### `activity_logs`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| user_name | text | NO | 'System'::text |
| action_type | text | NO | — |
| description | text | YES | — |
| related_entity_type | text | YES | — |
| related_entity_id | uuid | YES | — |
| metadata | jsonb | YES | '{}'::jsonb |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **RLS policies:** Authenticated can view logs (SELECT); Authenticated can insert logs (INSERT)

### `areas`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| city_id | uuid | NO | — |
| name | text | NO | — |
| pincode | text | YES | — |
| is_active | boolean | NO | true |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **FK:** `city_id` → `cities.id`
- **Unique:** city_id, name
- **RLS policies:** Anyone can read areas (SELECT); Auth can manage areas (ALL)

### `change_logs`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| entity_type | text | NO | — |
| entity_id | uuid | NO | — |
| field_name | text | NO | — |
| old_value | text | YES | — |
| new_value | text | YES | — |
| changed_by | text | NO | 'Admin'::text |
| reason | text | NO | — |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **RLS policies:** Auth can insert change_logs (INSERT); Auth can view change_logs (SELECT)

### `cities`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| state_id | uuid | NO | — |
| name | text | NO | — |
| is_active | boolean | NO | true |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **FK:** `state_id` → `states.id`
- **Unique:** name, state_id
- **RLS policies:** Anyone can read cities (SELECT); Auth can manage cities (ALL)

### `client_maid_assignments`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| client_id | uuid | NO | — |
| maid_id | uuid | NO | — |
| service_type | text | YES | — |
| agreed_salary | integer | YES | 0 |
| start_date | date | YES | CURRENT_DATE |
| end_date | date | YES | — |
| status | text | YES | 'active'::text |
| notes | text | YES | — |
| created_at | timestamp with time zone | YES | now() |

- **PK:** id
- **FK:** `client_id` → `clients.id`; `maid_id` → `maids.id`
- **RLS policies:** Auth can manage assignments (ALL)

### `client_replacements`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| client_id | uuid | NO | — |
| old_maid_id | uuid | YES | — |
| new_maid_id | uuid | YES | — |
| share_id | uuid | YES | — |
| replacement_date | date | YES | CURRENT_DATE |
| reason | text | YES | — |
| requested_by | text | YES | 'Client'::text |
| satisfaction_rating | integer | YES | — |
| cost_impact | integer | YES | 0 |
| days_since_last_replacement | integer | YES | 0 |
| notes | text | YES | — |
| created_at | timestamp with time zone | YES | now() |

- **PK:** id
- **FK:** `share_id` → `profile_shares.id`
- **RLS policies:** Auth can manage client_replacements (ALL)

### `client_requirements`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| client_id | uuid | NO | — |
| service_type | text | NO | — |
| location | text | NO | ''::text |
| budget_min | integer | NO | 0 |
| budget_max | integer | NO | 0 |
| hours_needed | text | NO | '8'::text |
| work_type | text | NO | 'full_time'::text |
| status | text | NO | 'open'::text |
| assigned_maid_id | uuid | YES | — |
| notes | text | YES | — |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |
| family_members | integer | YES | — |
| house_type | text | YES | — |
| urgency | text | YES | 'normal'::text |
| hiring_timeline | text | YES | — |
| stay_type | text | YES | — |
| has_pets | boolean | YES | false |
| pet_types | ARRAY | YES | '{}'::text[] |
| pet_count | integer | YES | 0 |
| baby_age | text | YES | — |
| pet_counts | jsonb | YES | '{}'::jsonb |
| skills | jsonb | YES | '{}'::jsonb |
| cook_details | jsonb | YES | — |
| pipeline_stage | text | YES | 'Fresh'::text |
| pipeline_reason | text | YES | — |
| needs_worker_type | text | YES | 'either'::text |
| hiring_address_type | text | YES | 'current'::text |
| hiring_address_country | text | YES | — |
| hiring_address_state | text | YES | — |
| hiring_address_city | text | YES | — |
| hiring_address_area | text | YES | — |
| hiring_address_pincode | text | YES | — |
| hiring_address_flat | text | YES | — |
| hiring_address_building | text | YES | — |
| hiring_address_landmark | text | YES | — |
| duration_value | integer | YES | — |
| duration_unit | text | YES | — |
| need_by_date | date | YES | — |
| lead_heat | text | YES | — |
| start_time | time without time zone | YES | — |
| end_time | time without time zone | YES | — |

- **PK:** id
- **FK:** `client_id` → `clients.id`
- **RLS policies:** Auth can manage client_requirements (ALL)

### `clients`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| client_name | text | NO | — |
| phone | text | NO | — |
| location | text | NO | — |
| services_needed | ARRAY | NO | '{}'::text[] |
| budget_min | integer | NO | 0 |
| budget_max | integer | NO | 0 |
| hours_needed | text | NO | '8'::text |
| timing | text | YES | — |
| bhk | text | YES | — |
| num_persons | integer | YES | 1 |
| live_in | boolean | YES | false |
| special_requirements | text | YES | — |
| status | text | NO | 'open'::text |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |
| lead_type | text | YES | 'unknown'::text |
| ready_to_pay | boolean | YES | false |
| contract_offer_amount | integer | YES | 0 |
| lead_score | integer | YES | 0 |
| score_note | text | YES | — |
| pipeline_stage | text | YES | 'fresh'::text |
| lost_reason | text | YES | — |
| enrolled_status | text | YES | 'not_enrolled'::text |
| contract_start_date | date | YES | — |
| contract_end_date | date | YES | — |
| contract_document_url | text | YES | — |
| payment_details | text | YES | — |
| payment_mode | text | YES | — |
| assigned_to | text | YES | — |
| deleted_at | timestamp with time zone | YES | — |
| payment_screenshot_url | text | YES | — |
| email | text | YES | — |
| hold_reason | text | YES | — |
| pref_age_min | integer | YES | — |
| pref_age_max | integer | YES | — |
| pref_religion | text | YES | — |
| pref_caste | text | YES | — |
| pref_locations | ARRAY | YES | '{}'::text[] |
| pref_experience | text | YES | 'any'::text |
| pref_experience_years | integer | YES | — |
| work_type | text | YES | 'full_time'::text |
| pref_notes | text | YES | — |
| ready_to_pay_status | text | YES | 'not_asked'::text |
| primary_service | text | YES | — |
| date_of_birth | date | YES | — |
| marriage_anniversary | date | YES | — |
| max_replacements | integer | YES | 3 |
| replacements_used | integer | YES | 0 |
| client_id | text | YES | — |
| last_activity_at | timestamp with time zone | YES | now() |
| is_blacklisted | boolean | NO | false |
| blacklist_reason | text | YES | — |
| blacklist_notes | text | YES | — |
| blacklisted_at | timestamp with time zone | YES | — |
| blacklisted_by | text | YES | — |
| marital_status | text | YES | — |
| lead_source | text | YES | — |
| lead_source_detail | text | YES | — |
| address_flat | text | YES | — |
| address_building | text | YES | — |
| address_landmark | text | YES | — |
| address_area | text | YES | — |
| address_city | text | YES | — |
| address_state | text | YES | — |
| address_pincode | text | YES | — |
| special_dates | jsonb | NO | '[]'::jsonb |

- **PK:** id
- **Unique:** client_id
- **RLS policies:** Authenticated users can update clients (UPDATE); Authenticated users can view clients (SELECT); Authenticated users can insert clients (INSERT); Authenticated users can delete clients (DELETE)

### `communities`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| religion_id | uuid | NO | — |
| name | text | NO | — |
| is_active | boolean | NO | true |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |
| is_default | boolean | NO | false |

- **PK:** id
- **FK:** `religion_id` → `religions.id`
- **Unique:** name, religion_id
- **RLS policies:** Auth can manage communities (ALL); Anyone can read communities (SELECT)

### `company_settings`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| company_name | text | NO | 'KaamCRM'::text |
| logo_url | text | YES | — |
| primary_color | text | YES | '#f97316'::text |
| knowledge_base_text | text | YES | — |
| max_employees | integer | YES | 10 |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |
| sharing_enabled | boolean | YES | true |
| public_fields | jsonb | YES | '{"name": true, "photo": true, "salary": true, "skills": true, "location": true, "experience": true}'::jsonb |
| company_phone | text | YES | ''::text |
| export_enabled | boolean | YES | true |
| daily_whatsapp_limit | integer | YES | 50 |
| bulk_delete_limit | integer | YES | 10 |
| pdf_html_template | text | YES | — |
| export_field_config | jsonb | NO | '{}'::jsonb |
| export_field_profiles | jsonb | NO | '[]'::jsonb |
| public_share_default_days | integer | NO | 7 |
| public_visibility_allowlist | jsonb | NO | '["name", "photo_url", "age", "gender", "religion", "community", "languages", "services", "primary_service", "skills", "work_type", "work_hours", "experience_years", "salary_min", "salary_max", "work_area", "available_now", "joining_urgency", "cook_details"]'::jsonb |
| cta_whatsapp_enabled | boolean | NO | true |
| cta_call_enabled | boolean | NO | true |
| contact_routing | text | NO | 'agency'::text |
| whatsapp_template | text | YES | — |
| pixel_meta_id | text | YES | — |
| gtm_id | text | YES | — |
| pdf_share_roles | ARRAY | NO | ARRAY['admin'::text, 'manager_head'::text] |

- **PK:** id
- **RLS policies:** Authenticated users can update settings (UPDATE); Authenticated users can view settings (SELECT); Authenticated users can insert settings (INSERT)

### `contact_relationships`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| name | text | NO | — |
| sort_order | integer | NO | 0 |
| is_active | boolean | NO | true |
| is_default | boolean | NO | false |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **Unique:** name
- **RLS policies:** Auth can manage contact_relationships (ALL); Anyone can read contact_relationships (SELECT)

### `contract_payments`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| contract_id | uuid | NO | — |
| amount | integer | NO | 0 |
| payment_mode | text | NO | 'cash'::text |
| transaction_id | text | YES | — |
| screenshot_url | text | YES | — |
| note | text | YES | — |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **FK:** `contract_id` → `contracts.id`
- **RLS policies:** Auth can manage contract_payments (ALL)

### `contracts`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| client_id | uuid | NO | — |
| maid_id | uuid | NO | — |
| requirement_id | uuid | YES | — |
| share_id | uuid | YES | — |
| contract_duration_months | integer | YES | 12 |
| custom_duration | text | YES | — |
| start_date | date | YES | CURRENT_DATE |
| end_date | date | YES | — |
| trial_days | integer | YES | 2 |
| trial_completed | boolean | YES | false |
| fee_type | text | YES | 'salary_based'::text |
| total_fee | integer | YES | 0 |
| fee_received | boolean | YES | false |
| advance_taken | boolean | YES | false |
| advance_amount | integer | YES | 0 |
| advance_reason | text | YES | — |
| replacements_allowed | integer | YES | 3 |
| replacements_used | integer | YES | 0 |
| custom_terms | text | YES | — |
| status | text | YES | 'active'::text |
| notes | text | YES | — |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |
| cancel_reason | text | YES | — |
| cancelled_at | timestamp with time zone | YES | — |
| payment_mode | text | YES | — |
| transaction_id | text | YES | — |
| payment_screenshot_url | text | YES | — |
| renewal_of | uuid | YES | — |
| template_type | text | YES | 'custom'::text |

- **PK:** id
- **FK:** `client_id` → `clients.id`; `maid_id` → `maids.id`; `renewal_of` → `contracts.id`; `requirement_id` → `client_requirements.id`
- **RLS policies:** Auth can manage contracts (ALL)

### `countries`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| name | text | NO | — |
| iso_code | text | NO | — |
| dial_code | text | NO | — |
| is_active | boolean | NO | true |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **Unique:** iso_code, name
- **RLS policies:** Anyone can read countries (SELECT); Auth can manage countries (ALL)

### `cuisines`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| name | text | NO | — |
| is_active | boolean | NO | true |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |
| service_key | text | YES | 'cook'::text |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |
| is_default | boolean | NO | false |

- **PK:** id
- **RLS policies:** Anyone can read cuisines (SELECT); Auth can manage cuisines (ALL)

### `custom_skills`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| name | text | NO | — |
| service_type | text | NO | — |
| parent_id | uuid | YES | — |
| is_active | boolean | NO | true |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |
| is_default | boolean | NO | false |

- **PK:** id
- **FK:** `parent_id` → `custom_skills.id`
- **RLS policies:** Anyone can view active skills (SELECT); Auth can manage skills (ALL)

### `dishes`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| cuisine_id | uuid | NO | — |
| name | text | NO | — |
| is_active | boolean | NO | true |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |
| is_default | boolean | NO | false |

- **PK:** id
- **FK:** `cuisine_id` → `cuisines.id`
- **RLS policies:** Anyone can read dishes (SELECT); Auth can manage dishes (ALL)

### `edit_reasons`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| category | text | NO | 'general'::text |
| label | text | NO | — |
| is_active | boolean | NO | true |
| is_system | boolean | NO | false |
| requires_note | boolean | NO | false |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **RLS policies:** Anyone can read edit_reasons (SELECT); Auth can manage edit_reasons (ALL)

### `export_jobs`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| entity | text | NO | — |
| profile_id | text | YES | — |
| profile_name | text | YES | — |
| status | text | NO | 'processing'::text |
| file_url | text | YES | — |
| file_path | text | YES | — |
| row_count | integer | NO | 0 |
| error_message | text | YES | — |
| created_by | text | NO | 'System'::text |
| created_by_id | uuid | YES | — |
| created_at | timestamp with time zone | NO | now() |
| completed_at | timestamp with time zone | YES | — |

- **PK:** id
- **RLS policies:** Auth update export_jobs (UPDATE); Auth read export_jobs (SELECT); Auth insert export_jobs (INSERT)

### `field_suggestions`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| field_name | text | NO | — |
| value | text | NO | — |
| created_by | text | NO | 'System'::text |
| status | text | NO | 'pending'::text |
| created_at | timestamp with time zone | NO | now() |
| corrected_value | text | YES | — |

- **PK:** id
- **RLS policies:** Auth can manage suggestions (ALL); Anyone can view suggestions (SELECT)

### `genders`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| name | text | NO | — |
| is_active | boolean | NO | true |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |
| is_default | boolean | NO | false |

- **PK:** id
- **Unique:** name
- **RLS policies:** Auth can manage genders (ALL); Anyone can read genders (SELECT)

### `hold_reasons`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| name | text | NO | — |
| is_active | boolean | NO | true |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |
| is_default | boolean | NO | false |

- **PK:** id
- **RLS policies:** Auth can manage hold_reasons (ALL)

### `import_logs`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| entity | text | NO | — |
| rows_total | integer | NO | 0 |
| rows_success | integer | NO | 0 |
| rows_failed | integer | NO | 0 |
| rows_updated | integer | NO | 0 |
| suggestions_logged | integer | NO | 0 |
| created_by | text | NO | 'System'::text |
| notes | text | YES | — |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **RLS policies:** Auth can manage import_logs (ALL)

### `knowledge_base`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| title | text | NO | — |
| content | text | NO | — |
| category | text | NO | 'general'::text |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |

- **PK:** id
- **RLS policies:** Authenticated users can insert kb (INSERT); Authenticated users can delete kb (DELETE); Authenticated users can view kb (SELECT); Authenticated users can update kb (UPDATE)

### `lead_sources`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| name | text | NO | — |
| category | text | NO | 'both'::text |
| is_active | boolean | NO | true |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |
| is_default | boolean | NO | false |

- **PK:** id
- **Unique:** category, name
- **RLS policies:** Anyone can read lead_sources (SELECT); Auth can manage lead_sources (ALL)

### `lost_reasons`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| name | text | NO | — |
| is_active | boolean | NO | true |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |
| is_default | boolean | NO | false |

- **PK:** id
- **RLS policies:** Auth can manage lost_reasons (ALL)

### `maid_availability_history`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| maid_id | uuid | NO | — |
| from_state | text | YES | — |
| to_state | text | NO | — |
| available_from_snapshot | date | YES | — |
| next_followup_date_snapshot | date | YES | — |
| reason_id | uuid | YES | — |
| reason_label | text | YES | — |
| note | text | YES | — |
| changed_by | text | NO | 'System'::text |
| changed_at | timestamp with time zone | NO | now() |
| source | text | NO | 'manual'::text |

- **PK:** id
- **RLS policies:** Auth insert availability history (INSERT); Auth read availability history (SELECT)

### `maid_contacts`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| maid_id | uuid | NO | — |
| relationship | text | NO | — |
| name | text | YES | — |
| phone | text | NO | — |
| is_whatsapp | boolean | NO | true |
| is_primary_backup | boolean | NO | false |
| notes | text | YES | — |
| sort_order | integer | NO | 0 |
| created_by | text | NO | 'System'::text |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |

- **PK:** id
- **RLS policies:** Auth can manage maid_contacts (ALL)

### `maid_profile_shares`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| token | text | NO | — |
| slug | text | NO | ''::text |
| maid_id | uuid | NO | — |
| client_id | uuid | YES | — |
| shared_by_user_id | uuid | YES | — |
| shared_by_name | text | NO | 'Admin'::text |
| created_at | timestamp with time zone | NO | now() |
| expires_at | timestamp with time zone | NO | (now() + '7 days'::interval) |
| revoked_at | timestamp with time zone | YES | — |
| last_viewed_at | timestamp with time zone | YES | — |
| views_count | integer | NO | 0 |
| status | text | NO | 'active'::text |
| pdf_enabled | boolean | NO | false |
| visibility_snapshot | jsonb | NO | '[]'::jsonb |
| cta_snapshot | jsonb | NO | '{}'::jsonb |
| tracking_snapshot | jsonb | NO | '{}'::jsonb |
| whatsapp_template_snapshot | text | YES | — |
| contact_routing_snapshot | jsonb | NO | '{}'::jsonb |

- **PK:** id
- **Unique:** token
- **RLS policies:** Auth can manage maid_profile_shares (ALL)

### `maids`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| name | text | NO | — |
| phone | text | NO | — |
| alt_phone | text | YES | — |
| age | integer | YES | — |
| gender | text | NO | 'female'::text |
| religion | text | YES | — |
| photo_url | text | YES | — |
| work_area | text | NO | — |
| current_address | text | NO | — |
| native_place | text | YES | — |
| services | ARRAY | NO | '{}'::text[] |
| work_type | text | NO | 'full_time'::text |
| work_hours | text | NO | '8'::text |
| skills | jsonb | NO | '{}'::jsonb |
| cook_details | jsonb | YES | — |
| salary_expectation | integer | YES | — |
| experience_years | integer | YES | — |
| languages | ARRAY | NO | '{}'::text[] |
| caller_notes | text | YES | — |
| referred_by_name | text | YES | — |
| referred_by_phone | text | YES | — |
| lead_source | text | NO | 'other'::text |
| acquisition_cost | integer | YES | 0 |
| status | text | NO | 'active'::text |
| times_shared | integer | NO | 0 |
| times_shortlisted | integer | NO | 0 |
| times_hired | integer | NO | 0 |
| documents | jsonb | NO | '[]'::jsonb |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |
| deleted_at | timestamp with time zone | YES | — |
| start_time | text | YES | — |
| end_time | text | YES | — |
| maid_id | text | YES | — |
| email | text | YES | — |
| aadhaar_number | text | YES | — |
| referral_source_type | text | YES | — |
| referral_entity_id | uuid | YES | — |
| agency_name | text | YES | — |
| lead_source_detail | text | YES | — |
| community | text | YES | — |
| primary_service | text | YES | — |
| date_of_birth | date | YES | — |
| marriage_anniversary | date | YES | — |
| pet_friendly | boolean | YES | false |
| pet_types_handled | ARRAY | YES | '{}'::text[] |
| is_blacklisted | boolean | NO | false |
| blacklist_reason | text | YES | — |
| blacklist_notes | text | YES | — |
| blacklisted_at | timestamp with time zone | YES | — |
| blacklisted_by | text | YES | — |
| marital_status | text | YES | — |
| divorce_notes | text | YES | — |
| salary_min | integer | YES | — |
| salary_max | integer | YES | — |
| address_flat | text | YES | — |
| address_building | text | YES | — |
| address_landmark | text | YES | — |
| address_area | text | YES | — |
| address_city | text | YES | — |
| address_state | text | YES | — |
| address_pincode | text | YES | — |
| available_now | boolean | YES | true |
| available_from | date | YES | — |
| already_working | boolean | YES | false |
| current_salary | integer | YES | — |
| joining_urgency | text | YES | — |
| salary_negotiable | boolean | YES | true |
| worker_type | text | YES | 'single_female'::text |
| partner_name | text | YES | — |
| partner_age | integer | YES | — |
| partner_phone | text | YES | — |
| partner_skills | ARRAY | YES | '{}'::text[] |
| both_live_in | boolean | YES | false |
| partner_skills_detailed | jsonb | YES | '{}'::jsonb |
| partner_experience_years | integer | YES | — |
| partner_languages | ARRAY | YES | '{}'::text[] |
| partner_driving_license | boolean | YES | false |
| partner_gender | text | YES | — |
| partner_aadhaar_number | text | YES | — |
| partner_documents | jsonb | YES | '[]'::jsonb |
| availability_state | text | NO | 'available_now'::text |
| availability_reason_id | uuid | YES | — |
| availability_note | text | YES | — |
| availability_updated_at | timestamp with time zone | YES | now() |
| availability_updated_by | text | YES | — |
| next_followup_date | date | YES | — |
| acceptable_work_types | ARRAY | NO | '{}'::text[] |
| acceptable_work_hours | ARRAY | NO | '{}'::text[] |

- **PK:** id
- **Unique:** maid_id
- **RLS policies:** Authenticated users can view maids (SELECT); Authenticated users can insert maids (INSERT); Authenticated users can delete maids (DELETE); Authenticated users can update maids (UPDATE)

### `manual_tasks`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| client_id | uuid | YES | — |
| task_type | text | NO | 'follow_up'::text |
| title | text | NO | ''::text |
| notes | text | YES | — |
| priority | text | NO | 'normal'::text |
| due_date | date | YES | — |
| status | text | NO | 'open'::text |
| completed_at | timestamp with time zone | YES | — |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |
| reminder_at | timestamp with time zone | YES | — |
| reminder_option | text | YES | — |
| is_overdue | boolean | YES | false |
| reminder_sent | boolean | NO | false |
| reminder_triggered_at | timestamp with time zone | YES | — |
| entity_type | text | NO | 'client'::text |
| entity_id | uuid | YES | — |
| assigned_to_user_id | uuid | YES | — |
| reminder_category | text | NO | 'follow_up'::text |

- **PK:** id
- **FK:** `client_id` → `clients.id`
- **RLS policies:** Auth can manage manual_tasks (ALL)

### `message_logs`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| campaign_id | uuid | YES | — |
| sender | text | NO | 'System'::text |
| recipient_name | text | NO | — |
| recipient_phone | text | NO | — |
| message_body | text | NO | — |
| status | text | NO | 'pending'::text |
| template_id | uuid | YES | — |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **FK:** `template_id` → `whatsapp_templates.id`
- **RLS policies:** Auth can manage message_logs (ALL)

### `pipeline_stages`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| name | text | NO | — |
| category | text | NO | 'active'::text |
| sort_order | integer | NO | 0 |
| is_default | boolean | NO | false |
| created_at | timestamp with time zone | NO | now() |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |

- **PK:** id
- **RLS policies:** Auth can manage pipeline_stages (ALL)

### `profile_fields`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| entity_type | text | NO | — |
| section_key | text | NO | — |
| field_key | text | NO | — |
| label | text | NO | — |
| display_type | text | NO | 'text'::text |
| order_index | integer | NO | 0 |
| is_visible_internal | boolean | NO | true |
| is_visible_client | boolean | NO | true |
| is_active | boolean | NO | true |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |

- **PK:** id
- **Unique:** entity_type, field_key
- **RLS policies:** Anyone can read profile_fields (SELECT); Auth can manage profile_fields (ALL)

### `profile_sections`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| entity_type | text | NO | — |
| section_key | text | NO | — |
| label | text | NO | — |
| order_index | integer | NO | 0 |
| is_visible_internal | boolean | NO | true |
| is_visible_client | boolean | NO | true |
| is_active | boolean | NO | true |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |

- **PK:** id
- **Unique:** entity_type, section_key
- **RLS policies:** Anyone can read profile_sections (SELECT); Auth can manage profile_sections (ALL)

### `profile_shares`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| maid_id | uuid | NO | — |
| client_id | uuid | NO | — |
| shared_by | text | YES | 'Admin'::text |
| status | text | YES | 'shared'::text |
| notes | text | YES | — |
| created_at | timestamp with time zone | YES | now() |
| updated_at | timestamp with time zone | YES | now() |
| trial_scheduled | boolean | YES | false |
| trial_days | integer | YES | — |
| trial_start_date | date | YES | — |
| trial_end_date | date | YES | — |
| trial_status | text | YES | — |
| trial_notes | text | YES | — |
| hired_as | text | YES | — |
| rejection_reason | text | YES | — |
| status_reason | text | YES | — |
| status_history | jsonb | YES | '[]'::jsonb |

- **PK:** id
- **FK:** `client_id` → `clients.id`; `maid_id` → `maids.id`
- **RLS policies:** Auth can manage profile_shares (ALL)

### `profiles`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | — |
| full_name | text | YES | — |
| role | text | NO | 'caller'::text |
| avatar_url | text | YES | — |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |
| phone | text | YES | — |
| email | text | YES | — |
| status | text | NO | 'pending'::text |

- **PK:** id
- **FK:** `id` → `auth.users.id`
- **RLS policies:** Users can view own profile (SELECT); Admins can delete profiles (DELETE); Admins can view all profiles (SELECT); Admins can update all profiles (UPDATE); Users can insert own profile (INSERT); Users can update own profile (UPDATE)

### `public_share_views`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| share_id | uuid | NO | — |
| viewed_at | timestamp with time zone | NO | now() |
| ip_hash | text | YES | — |
| user_agent | text | YES | — |
| referrer | text | YES | — |

- **PK:** id
- **RLS policies:** Auth can view public_share_views (SELECT)

### `qa_issues`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| module | text | NO | — |
| severity | text | NO | 'medium'::text |
| title | text | NO | — |
| repro_steps | text | YES | — |
| notes | text | YES | — |
| status | text | NO | 'open'::text |
| reporter | text | NO | 'Admin'::text |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |

- **PK:** id
- **RLS policies:** Auth can view qa_issues (SELECT); Auth can insert qa_issues (INSERT); Admins can delete qa_issues (DELETE); Auth can update qa_issues (UPDATE)

### `reason_catalog`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| category | text | NO | — |
| name | text | NO | — |
| is_active | boolean | NO | true |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |
| is_default | boolean | NO | false |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **Unique:** category, name
- **RLS policies:** Anyone can read reason_catalog (SELECT); Auth can manage reason_catalog (ALL)

### `religions`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| name | text | NO | — |
| is_active | boolean | NO | true |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |
| is_default | boolean | NO | false |

- **PK:** id
- **Unique:** name
- **RLS policies:** Auth can manage religions (ALL); Anyone can read religions (SELECT)

### `reminder_logs`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| task_id | uuid | NO | — |
| client_id | uuid | YES | — |
| channel | text | NO | 'internal'::text |
| status | text | NO | 'notified'::text |
| payload | jsonb | NO | '{}'::jsonb |
| error | text | YES | — |
| triggered_at | timestamp with time zone | NO | now() |

- **PK:** id
- **RLS policies:** Auth can view reminder_logs (SELECT); Auth can insert reminder_logs (INSERT)

### `replacement_requests`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| client_id | uuid | NO | — |
| requirement_id | uuid | YES | — |
| contract_id | uuid | YES | — |
| current_maid_id | uuid | YES | — |
| new_maid_id | uuid | YES | — |
| reason | text | NO | 'other'::text |
| priority | text | NO | 'normal'::text |
| status | text | NO | 'open'::text |
| notes | text | YES | — |
| timeline | jsonb | NO | '[]'::jsonb |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |

- **PK:** id
- **FK:** `client_id` → `clients.id`; `contract_id` → `contracts.id`; `current_maid_id` → `maids.id`; `new_maid_id` → `maids.id`; `requirement_id` → `client_requirements.id`
- **RLS policies:** Auth can manage replacement_requests (ALL)

### `revenue_entries`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| entity_type | text | NO | — |
| entity_id | uuid | NO | — |
| requirement_id | uuid | YES | — |
| amount | integer | NO | 0 |
| payment_date | date | NO | CURRENT_DATE |
| payment_type | text | NO | 'other'::text |
| notes | text | YES | — |
| created_by | text | NO | 'Admin'::text |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **FK:** `requirement_id` → `client_requirements.id`
- **RLS policies:** Auth can manage revenue_entries (ALL)

### `role_permissions`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| role | text | NO | — |
| can_import | boolean | NO | false |
| can_export | boolean | NO | false |
| allowed_profile_ids | jsonb | NO | '[]'::jsonb |
| updated_at | timestamp with time zone | NO | now() |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **Unique:** role
- **RLS policies:** Admins manage role_permissions (ALL); Auth can read role_permissions (SELECT); Anyone auth can read role_permissions (SELECT)

### `salary_presets`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| work_type | text | NO | — |
| amount | integer | NO | — |
| sort_order | integer | NO | 0 |
| is_active | boolean | NO | true |
| created_at | timestamp with time zone | NO | now() |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |
| is_default | boolean | NO | false |

- **PK:** id
- **Unique:** amount, work_type
- **RLS policies:** Auth can manage salary_presets (ALL); Anyone can read salary_presets (SELECT)

### `service_categories`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| key | text | NO | — |
| label | text | NO | — |
| icon | text | NO | '🔧'::text |
| sort_order | integer | NO | 0 |
| is_active | boolean | NO | true |
| created_at | timestamp with time zone | NO | now() |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |
| is_default | boolean | NO | false |

- **PK:** id
- **Unique:** key
- **RLS policies:** Auth can manage service_categories (ALL); Anyone can read service_categories (SELECT)

### `states`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| country_id | uuid | NO | — |
| name | text | NO | — |
| code | text | YES | — |
| is_active | boolean | NO | true |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **FK:** `country_id` → `countries.id`
- **Unique:** country_id, name
- **RLS policies:** Auth can manage states (ALL); Anyone can read states (SELECT)

### `suggested_matches`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| requirement_id | uuid | NO | — |
| maid_id | uuid | NO | — |
| score | integer | NO | 0 |
| breakdown | jsonb | NO | '{}'::jsonb |
| status | text | NO | 'suggested'::text |
| created_at | timestamp with time zone | NO | now() |

- **PK:** id
- **Unique:** maid_id, requirement_id
- **RLS policies:** Auth can manage suggested_matches (ALL)

### `whatsapp_templates`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| name | text | NO | — |
| body | text | NO | — |
| category | text | NO | 'general'::text |
| created_at | timestamp with time zone | NO | now() |
| updated_at | timestamp with time zone | NO | now() |

- **PK:** id
- **RLS policies:** Auth can manage templates (ALL)

### `work_types`

| Column | Type | Null | Default |
|---|---|---|---|
| id | uuid | NO | gen_random_uuid() |
| name | text | NO | — |
| key | text | NO | — |
| is_active | boolean | NO | true |
| sort_order | integer | NO | 0 |
| created_at | timestamp with time zone | NO | now() |
| is_system | boolean | NO | false |
| is_locked | boolean | NO | false |
| is_default | boolean | NO | false |

- **PK:** id
- **Unique:** key, name
- **RLS policies:** Auth can manage work_types (ALL); Anyone can read work_types (SELECT)
---

## 6. ER diagram

```mermaid
erDiagram
    auth.users ||--o{ profiles : "id"
    cities ||--o{ areas : "city_id"
    client_requirements ||--o{ contracts : "requirement_id"
    client_requirements ||--o{ replacement_requests : "requirement_id"
    client_requirements ||--o{ revenue_entries : "requirement_id"
    clients ||--o{ client_maid_assignments : "client_id"
    clients ||--o{ client_requirements : "client_id"
    clients ||--o{ contracts : "client_id"
    clients ||--o{ manual_tasks : "client_id"
    clients ||--o{ profile_shares : "client_id"
    clients ||--o{ replacement_requests : "client_id"
    contracts ||--o{ contract_payments : "contract_id"
    contracts ||--o{ contracts : "renewal_of"
    contracts ||--o{ replacement_requests : "contract_id"
    countries ||--o{ states : "country_id"
    cuisines ||--o{ dishes : "cuisine_id"
    custom_skills ||--o{ custom_skills : "parent_id"
    maids ||--o{ client_maid_assignments : "maid_id"
    maids ||--o{ contracts : "maid_id"
    maids ||--o{ profile_shares : "maid_id"
    maids ||--o{ replacement_requests : "current_maid_id"
    maids ||--o{ replacement_requests : "new_maid_id"
    profile_shares ||--o{ client_replacements : "share_id"
    religions ||--o{ communities : "religion_id"
    states ||--o{ cities : "state_id"
    whatsapp_templates ||--o{ message_logs : "template_id"```

---

## 7. Database functions & triggers (server-side business logic)

These encode business rules that MUST be reimplemented in any new stack (as service-layer code or DB triggers).

| Function | Attached to | Rule |
|---|---|---|
| `handle_new_user()` | `auth.users` AFTER INSERT | Creates the `profiles` row on signup |
| `update_updated_at_column()` | many tables BEFORE UPDATE | Maintains `updated_at` |
| `generate_maid_id()` | `maids` BEFORE INSERT | Human ID: `{ServiceCode}-{CITY3}-{hours}-{seq}` e.g. `CK-AND-8-014` |
| `generate_client_id()` | `clients` BEFORE INSERT | Human ID: `CL-{CITY3}-{seq}` |
| `validate_maid_availability()` | `maids` BEFORE INS/UPD | Requires `available_from` + reason for states `future/on_job/notice_period/gaav`; auto-computes `next_followup_date`; stamps `availability_updated_at`; mirrors legacy `available_now` boolean |
| `log_maid_availability_change()` | `maids` AFTER INS/UPD | Appends a row to `maid_availability_history` on every state change |
| `enforce_blacklist_admin_only()` | `maids`, `clients` BEFORE UPDATE | Only admins may change blacklist fields; stamps/clears `blacklisted_at` |
| `enforce_maid_contact_rules()` | `maid_contacts` BEFORE INS/UPD | Max 5 contacts per maid; only one `is_primary_backup` |
| `enforce_task_assignment_rules()` | `manual_tasks` BEFORE INS/UPD | Admin → anyone; manager/manager_head → self or callers; caller → self only |
| `sync_contract_side_effects()` | `contracts` AFTER INS/UPD | On active contract insert: requirement → `matched` + `assigned_maid_id` + closed/hired stage, client → `enrolled`, maid `times_hired += 1`. On `fee_received` false→true with `total_fee > 0`: auto-insert a `revenue_entries` row (idempotent) |
| `protect_system_rows()` | all vocabulary tables | Cannot delete `is_system` rows; cannot rename `is_locked` rows |
| `is_admin(uuid)` | — | Security-definer role check used by RLS |
| `increment_maid_shared(uuid)` | — | `maids.times_shared += 1` |
| `increment_share_view(uuid)` | — | Public share view counter + `last_viewed_at` |
| `sweep_expired_shares()` | — | Bulk-marks active shares past `expires_at` as `expired` |

Additional constraint: a **partial unique index guarantees one `active` contract per `requirement_id`**.

---

## 8. Business workflows step by step

### 8.1 Maid registration (single worker)
1. Readiness dialog: caller confirms photo + Aadhaar front/back are in hand; cancelling exits the flow.
2. **Step 1 Identity** — name, 10-digit phone, optional Aadhaar. Debounced (500 ms) duplicate lookup against `maids.phone`, `maids.partner_phone`, `clients.phone`, `maids.aadhaar_number`, `maids.partner_aadhaar_number`. Worker type chosen here (`single_female | single_male | couple`); choosing couple switches to the couple wizard.
3. **Step 2 Service & Salary** — ≥1 service, ≥1 skill per selected service, work type, work hours, work area, salary min/max, lead source. `salary_expectation` mirrors `salary_max` for backward compatibility.
4. **Step 3 Availability** — availability state, available-from, joining urgency, already working, current salary, negotiable. All optional at registration.
5. **Step 4 More Details** — alt phone, email, DOB (auto age), gender, religion → community, native place, marital status, address block, notes.
6. **Step 5 Documents** — languages with proficiency, pet-friendly, photo/Aadhaar/extra uploads to the `maid-documents` bucket.
7. **Submit** — duplicate checks re-run, files uploaded, `documents[]` JSON assembled, single INSERT into `maids`, `generate_maid_id` trigger assigns the human ID, `logActivity('maid_added')`.

### 8.2 Maid registration (couple)
Same five steps, but the form for "Worker B" is the *same components* driven through a field-name proxy that maps `name→partner_name`, `phone→partner_phone`, etc. Services/skills are captured independently for each partner; work type, hours, salary, area and lead source are shared. Result is **one** `maids` row with `worker_type='couple'` and populated `partner_*` columns — never two rows.

### 8.3 Client onboarding
1. **Step 1 Basic Info** — name + phone required; duplicate check vs `clients` and `maids`; immediate minimal INSERT into `clients` so an id exists. Steps 2–4 stay locked until this succeeds.
2. **Step 2 Requirements** — delegates to the requirements manager (below); can be skipped.
3. **Step 3 Lead Qualification** — patches lead type, readiness to pay, offer amount, lead score + note, special requirements, lead source + detail.
4. **Step 4 Special Dates** — DOB, anniversary, arbitrary special dates; then the wizard resets for the next client.

Contracts are deliberately **not** created in this wizard.

### 8.4 Requirement creation & pipeline progression
1. Max 10 requirements per client. New requirement defaults to `status='open'`, `pipeline_stage='Fresh'`.
2. Validation: `service_type` required, `budget_min ≤ budget_max`, `pref_age_min ≤ pref_age_max`.
3. `location` is derived from the structured address (`hiring_address_area || hiring_address_city`) — single source of truth for matching.
4. Maid preferences are stored inside `skills._preferences`; cook details only when `service_type='cook'`.
5. Stage change: stages come from `pipeline_stages`. If the target stage's category is `lost` or `hold`, a reason dialog opens sourced from `lost_reasons` / `hold_reasons`; at least one reason (or free-text "Other") is mandatory and is persisted to `pipeline_reason`. Other stages transition immediately.
6. Reaching a closed/"hired" stage happens automatically through the contract trigger, not manually.

### 8.5 Matching → sharing → trial
1. Open the match engine for a requirement; exclusion rules and hard filters are applied, then weighted scoring (see §9).
2. **Shortlist** → `profile_shares` row `status='shortlisted'`.
3. **Share** → `profile_shares` row `status='shared'` + WhatsApp/copy link; or create a tokenised public link (`maid_profile_shares`) with visibility/CTA/tracking snapshots, expiry, and an auto 24-hour follow-up task.
4. Status transitions in the share pipeline (`shared → shortlisted → trial → hired | rejected`) each require a reason and append to `status_history`. `trial` computes `trial_end_date = trial_start_date + trial_days`.
5. `hired` as *replacement* → writes `client_replacements` + increments `clients.replacements_used`. `hired` as *new contract* → opens the contract dialog.

### 8.6 Contract lifecycle
1. Choose requirement + template (template seeds trial days, duration, replacements allowed, fee type, terms).
2. Trial section first; commercial fields unlock only after `trial_completed`.
3. Insert `contracts` with `status='active'`; DB rejects a second active contract for the same requirement.
4. Trigger side effects: requirement → matched/assigned/hired stage, client → enrolled, maid `times_hired += 1`.
5. Payments recorded in `contract_payments` (amount, mode, transaction id, screenshot, note). Derived status: unpaid / partial / paid.
6. Marking `fee_received = true` with a positive `total_fee` auto-creates a `revenue_entries` row.
7. **Renewal**: old contract set to `completed` (extend) or `replaced` (new maid), new contract created with `renewal_of` and `trial_completed = true`.
8. **Cancellation**: `status='cancelled'`, `cancelled_at`, `cancel_reason`; optionally reopens the requirement (`status='open'`, `assigned_maid_id=null`, stage `Searching`).

### 8.7 Replacement lifecycle
1. Create request: requires an active contract, a requirement, and a resolvable current maid; blocked if an active request already exists for that requirement. Timeline seeded with `{status:'open'}`.
2. Progress through `searching → profile_sent → trial`; each change appends to the timeline.
3. Assign new maid → sets `new_maid_id`, force-closes the request, updates `client_requirements.assigned_maid_id`, inserts a `client_replacements` audit row, increments `contracts.replacements_used`.
4. `client_replacements` can also be logged manually (old/new maid, reason, requested by, satisfaction 1–5, cost impact, days since last replacement).

### 8.8 Maid availability lifecycle
States: `available_now`, `future`, `on_job`, `notice_period`, `gaav`, `unreachable`, `not_interested`.
Date + reason are mandatory for `future/on_job/notice_period/gaav`. Auto follow-up date:

| State | Follow-up |
|---|---|
| future | available_from − 3 days |
| on_job | available_from − 5 days |
| notice_period | available_from − 1 day |
| gaav | available_from − 2 days |
| unreachable | today + 2 days |
| not_interested | today + 30 days |

Saving requires an audit reason, writes through the edit engine (one `change_logs` row per changed field), logs to `maid_availability_history`, and optionally creates a follow-up task.

### 8.9 Audit & activity logging
- **`change_logs`** — one row per changed field: `entity_type`, `entity_id`, `field_name` (`section.field`), old/new value, `changed_by`, **mandatory `reason`**. Written by the edit engine, which also refuses silent no-ops (zero rows updated ⇒ permission error).
- **`activity_logs`** — coarse events (maid_added, client_edited, profile_shared, blacklisted, record_restored…). Logging a client-related event also bumps `clients.last_activity_at`, which drives the "no activity for 2+ days" task rule.

### 8.10 Soft delete & trash
`maids` / `clients` set `deleted_at`; all operational queries filter `deleted_at IS NULL`. Trash bin lists deleted rows with a 30-day countdown, supports restore (`deleted_at = NULL`) and permanent delete (hard DELETE), both logged.

### 8.11 Bulk import / export
- **Import**: parse CSV → map fields → resolve master vocabulary case-insensitively; unknown values are queued into `field_suggestions` for admin approval instead of auto-creating. Row-by-row insert, per-row error collection, summary written to `import_logs`.
- **Export**: small exports build an XLSX in the browser; large exports create an `export_jobs` row and call the `process-export` function, which writes a CSV to the `exports` bucket and flips the job to `ready` with a download URL.

---

## 9. Matching engine specification

**Exclusion rules (applied first, configurable):** rejected within N days (default on, 30/60/90/365), already shared with this client (off), previously worked for this client (off), blacklisted (on).

**Hard filters (all must pass):**
1. `maids.services` contains `requirement.service_type`.
2. Maid's `work_hours` or any `acceptable_work_hours` ≥ `requirement.hours_needed`.
3. Maid's `work_type` or any `acceptable_work_types` matches the requested work type (case-insensitive).
4. Location overlap between `requirement.location` and `maids.work_area` (word-level or substring, case-insensitive).

**Weighted soft score (each 0–100):**

```
total = min(100, round(
      location   * 0.25
    + skills     * 0.35
    + salary     * 0.25
    + experience * 0.08
    + language   * 0.07
) + workerTypeBoost)
```

| Dimension | Rule |
|---|---|
| location | exact 100, substring 75, word overlap 50, else 0 |
| skills | no required skills → 80; maid has none → 20; else matched/required × 100 |
| salary | within budget 100; below min 90; ≤10% over 70; ≤25% over 40; else 10; unknown 70 |
| experience | ≥5y 100, ≥3y 80, ≥1y 60, else 30; unknown 50 |
| language | none required 70; maid none 30; zero matches 20; else matched/required × 100 |

**Worker-type boost:** exact match +15; generic "single" vs any single +10; couple requested & couple +15; couple requested & single −10; gendered single requested & couple −8; other mismatch −5; "either" 0.

**Bands:** ≥80 Excellent, ≥60 Good, else Average.

---

## 10. API surface (edge functions + data access)

There is no bespoke REST API: the SPA talks to PostgREST directly (RLS-enforced) for CRUD, plus six serverless functions for privileged or external work.

| Function | Method | Auth | Request | Response | Purpose |
|---|---|---|---|---|---|
| `admin-users` | POST | User JWT **+ admin role check** | `{action: create\|delete\|approve\|suspend\|update_role\|list, ...}` | `{success, user_id?}` / `{error}` | User administration via the auth admin API + `profiles` |
| `genie-chat` | POST | User JWT (queries run as that user, RLS applies) | `{messages[], context?}` | `{content, proposed_action}` | AI assistant with 11 read-only tools; never writes — returns proposals |
| `process-export` | POST | User JWT + job ownership check | `{job_id, entity, rows[], filename, from?, to?}` | `{ok, file_url, rows}` | CSV build → storage upload → `export_jobs` update |
| `public-share` | GET/POST | **none** (anonymous) | `?handle=slug-token` | `{status, branding, cta, pdf_enabled, tracking, maid, expires_at}` | Resolves a public share token, projects allowed fields only, counts the view |
| `send-reminders` | any | Service-role bearer only | — | `{ok, processed, escalated, overdueMarked, errors}` | Cron: dispatch due reminders, mark overdue, escalate |
| `availability-auto-flip` | any | Service-role bearer only | — | `{ok, flipped, results[]}` | Cron: flip due maids to `available_now`, create confirmation tasks |

**Genie tools (read-only):** `search_clients`, `search_maids`, `get_client_history`, `get_maid_history`, `search_requirements`, `search_contracts`, `match_maids_for_requirement`, `match_clients_for_maid`, `get_dashboard_stats`, `search_tasks`, `propose_action`.

**Client-side data layer** (`src/lib`): `activityLogger`, `contractService`, `matchScoring`, `exportUtils` / `exportFields`, `pdfProfile` / `contractPdf`, `whatsappUtils`, `phoneNormalize`, `shareToken`, `importGlobals` / `importParse` / `maidImport` / `clientImport`, `chatParser`, `profileCompletion` / `profileFieldResolver`, `edit/editEngine`, and a generic `filters/queryBuilder` + per-entity field registries powering all list pages (search, filter operators, sort, pagination, URL sync, saved views).

---

## 11. External integrations

| Integration | Status | Data flow |
|---|---|---|
| **Lovable AI Gateway** (Gemini 2.5 Flash) | Live | Chat history + CRM records fetched by tools are sent out; assistant text + proposed action returned |
| **WhatsApp** | Deep links only (`wa.me`) | Message text is pre-filled in the user's own WhatsApp; no Business API. `sendWhatsAppAPI()` is an unimplemented placeholder |
| **Google Tag Manager / Meta Pixel** | IDs stored + snapshotted per share and returned by `public-share`; script injection not confirmed in the render path | Outbound analytics on public profile pages |
| **Object storage** | Live | `maid-documents` (private), `exports` (private) |
| **Payments** | ❌ none | `contracts.payment_mode`, `transaction_id`, screenshots are manual entry only |
| **Telephony / TeleCRM / IVR** | ❌ none | — |
| **Email / SMTP** | ❌ none | Reminders are internal-only (`reminder_logs.channel = 'internal'`) |

---

## 12. Background jobs, cron & automations

Scheduled with `pg_cron` + `pg_net`, authenticated with the service-role key:

1. **`send-reminders`** — dispatch due reminders (race-safe claim via conditional update), mark `due_date < today` tasks as overdue + urgent, escalate tasks whose reminder fired ≥2 h ago and are still open (skipping double escalation). All events land in `reminder_logs`.
2. **`availability-auto-flip`** — daily: maids in `future/on_job/gaav/notice_period` with `available_from <= today` flip to `available_now`; history row tagged `auto_flip`; a high-priority confirmation task is created for the resolved caller (last updater → last change-log author → unassigned); activity logged.
3. **`sweep_expired_shares()`** — marks active public shares past their expiry as `expired`.
4. **Derived (no job needed)** — the six task rules in §2.7 are computed on read.

---

## 13. File storage

| Bucket | Public | Contents |
|---|---|---|
| `maid-documents` | No | Maid photo, Aadhaar front/back, extra documents, payment screenshots, company logo |
| `exports` | No | Generated CSV export files, served via signed/public URL to the job creator |

---

## 14. Frontend architecture & shared components

- **Design system**: dark professional CRM theme, primary orange `#f97316`, semantic Tailwind tokens only (no hardcoded colours), shadcn/ui primitives.
- **Shared building blocks**: `DataTable`, `OperationalToolbar`, `FilterBar` + condition builder, `SearchableSelect(WithAdd)`, `SmartCombobox`, `AddressBlock`, `LocationCascade` (country → state → city → area), `PhoneWithCountry`, `ServiceSelector`, `SkillSelector`, `CuisinePicker`, `SalaryRangeSelector`, `WorkTypeHoursSelector`, `DOBAgeInput`, `ChipInput`, `ProfileTabsShell`, `DynamicProfile` (config-driven sections/fields), `SectionEditor` / `InlineFieldEditor` (edit engine UI), `ChangeReasonDialog`, `DeleteConfirmDialog`, `BlacklistDialog`.
- **Unified form architecture**: create and edit reuse the same field components; profile pages render from `profile_sections` / `profile_fields` configuration when populated.
- **Hooks**: `useAuth`, `useUserRole`, `usePermissions`, `useGlobalData`, `useSkills`, `useServiceCategories`, `useLeadSources`, `useSalaryPresets`, `useEditReasons`, `useEntityList`, `useSavedViews`, `useColumnPrefs`, `useTasksData`, `useSuggestedMatches`, `useProfileConfig`.

---

## 15. Migration notes for a PHP + MySQL rebuild

1. **UUIDs** — keep UUID primary keys (`CHAR(36)`); generate in application code.
2. **Arrays → JSON or child tables.** `services`, `languages`, `pref_locations`, `acceptable_work_types`, `acceptable_work_hours`, `pet_types`, `partner_*` arrays. Matching queries currently use Postgres `overlaps`/`contains`; in MySQL use `JSON_CONTAINS` or normalise into join tables (recommended for `maid_services`, `maid_languages`).
3. **jsonb → JSON.** `skills`, `cook_details`, `documents`, `special_dates`, `timeline`, `status_history`, `visibility_snapshot`, `cta_snapshot`, `tracking_snapshot`, `metadata`, `allowed_profile_ids`.
4. **Triggers.** Reimplement §7 either as MySQL triggers or (preferred) as service-layer methods so the logic is testable: ID generation, availability validation + follow-up computation, availability history, blacklist admin guard, contact limits, task assignment rules, contract side effects, system-row protection, `updated_at`.
5. **Partial unique index** (`one active contract per requirement`) has no MySQL equivalent — enforce in the service layer inside a transaction, or use a generated column trick (`requirement_id` duplicated only when status = 'active').
6. **RLS → middleware.** Replace row-level security with a server-side authorization layer implementing the role matrix in §4.
7. **Edge functions → controllers/CLI.** `admin-users`, `process-export` become authenticated controllers; `send-reminders` and `availability-auto-flip` become cron CLI commands; `public-share` becomes an unauthenticated controller that must keep the **hard PII blocklist** and the visibility snapshot behaviour.
8. **Storage** — S3 or local disk with private ACL and signed URLs; never expose maid documents publicly.
9. **Auth** — email/password, `pending → active` admin approval, 24-hour absolute session lifetime.
10. **Keep the vocabulary-table pattern.** It is the backbone of the whole product; hardcoding dropdowns will break admin configurability.

---

## 16. Known gaps, dead code & loopholes

- `src/pages/Index.tsx` and `src/pages/BulkUpload.tsx` are not routed (dead files). `BulkUpload` also performs imports without duplicate detection or transactions.
- Match scoring exists in two places (frontend `matchScoring.ts` and inside `genie-chat`) and can drift — unify it in the rebuild.
- `preferenceBoost()` exists but is not wired into the main match engine loop.
- `sendWhatsAppAPI()` is a console-log placeholder; no WhatsApp Business API.
- Reminders are logged internally only — no email/SMS/push channel is actually delivered.
- GTM/Meta Pixel IDs are captured and returned to the public page, but script injection was not found in the render path.
- Requirement deletion and `contract_payments` deletion are hard deletes (no trash).
- `profile_sections` / `profile_fields` are currently empty, so dynamic profile rendering falls back to hardcoded sections.
- Most RLS policies are "any authenticated user"; the role matrix is enforced mainly in the UI. Tighten this in the rebuild.
- Admin pages other than `/qa-center` and the import/export routes are not wrapped in `RoleGuard` — they rely on UI gating only.
