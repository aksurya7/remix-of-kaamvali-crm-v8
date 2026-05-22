# PHASE EDIT.AUDIT.1 — Full Edit System Architecture Audit

**Status:** AUDIT ONLY — no implementation.
**Scope:** Every place a user mutates an existing record in the CRM.
**Goal:** Map the current edit architecture in enough detail to redesign it into a single canonical, permission-aware, audit-safe editing system.

---

## 0. TL;DR

The CRM does NOT have one edit system. It has **at least 8 different edit patterns** that evolved independently:

| # | Pattern | Used by |
|---|---------|---------|
| 1 | **Full-page wizard edit** (5 steps) | `pages/EditMaid.tsx` (maid edit) |
| 2 | **Single giant modal edit** (long form) | `EditMaidDialog`, `EditClientDialog` |
| 3 | **Section-scoped modal with diff + reason** | `SectionEditDialog` (maid/client KV blocks) |
| 4 | **Inline status/stage update** (Select → direct `.update()`) | `MaidProfile` status, `ClientProfile` services, requirements pipeline |
| 5 | **Create-or-edit hybrid dialog** | `ClientRequirementsManager` (req), `ManualTaskDialog` (tasks), `CreateContractDialog` (contracts) |
| 6 | **Admin vocab inline-row editor** | `ReasonsManager`, `PipelineStagesManager`, `SalaryPresetsManager`, `LeadSourcesManager`, `GlobalModulesManager` |
| 7 | **Specialised single-purpose dialogs** | `BlacklistDialog`, `ChangeReasonDialog`, `StageReasonDialog`, `RenewContractDialog`, `ShareWithClientDialog` |
| 8 | **Direct mutation from list rows / chat** | `Replacements.tsx`, `ChatAssistant.tsx`, `Contracts.tsx` (auto-complete) |

There are **two parallel edit paths for the same maid** (`EditMaid.tsx` page + `EditMaidDialog.tsx` modal) with **different field coverage and different validation**. That alone is the single biggest source of stale-data / silent-overwrite risk.

Almost no edit surface uses **React Hook Form**, **Zod**, or any controlled validation layer. State is hand-rolled `useState({ ...record })` everywhere. Form library is installed (`components/ui/form.tsx`) but unused outside the design system shell.

Audit logging (`change_logs`) is implemented in **only 3 surfaces**: `EditMaidDialog`, `EditClientDialog`, `SectionEditDialog`, plus the wizard `EditMaid.tsx`. Every other edit path writes silently. The `change_logs` table is therefore **structurally incomplete** and cannot be trusted as a source of truth for "what changed and why".

There is **no RBAC enforcement** on edits at the DB layer. RLS on `maids`, `clients`, `contracts`, `client_requirements`, `client_replacements`, `contract_payments`, `manual_tasks` is `USING (true)` for any authenticated user. All restrictions are frontend-only and can be bypassed from devtools or the chat assistant.

---

## 1. Current Edit Flows — Per Entity

### 1.1 Maids

| Surface | File | Pattern | Audit? | Notes |
|---|---|---|---|---|
| Full edit (page) | `pages/EditMaid.tsx` | 5-step wizard | ✅ writes `change_logs` + activity | Distinct field set from dialog. Re-runs through registration steps but **without** the new Step 3 (Availability) — `available_now`, `available_from`, `joining_urgency`, `already_working`, `current_salary`, `salary_negotiable` are NOT editable here. |
| Quick edit (modal) | `components/EditMaidDialog.tsx` | giant modal | ✅ writes `change_logs` | Different field list (~30 fields). Edits identity, address, salary, lead source, marital. Skips: services, skills, cook_details, photo, documents, languages, pet, partner/couple, worker_type, blacklist, availability columns. |
| Section edit | `components/shared/SectionEditDialog.tsx` (used from `MaidProfile`) | scoped modal + reason | ✅ writes `change_logs` | Per-block save. Field set is determined by the calling KV block. |
| Status flip | `pages/MaidProfile.tsx` line 81 | inline `Select` → direct `update({status})` | ⚠️ activity only, NO `change_logs`, NO reason | One-click write. |
| Soft delete | `pages/MaidProfile.tsx`, `pages/MaidList.tsx` | confirm + `update({deleted_at})` | ⚠️ activity only | Now guarded by `useDeleteConfirm`. |
| Blacklist | `components/shared/BlacklistDialog.tsx` | dedicated dialog | ⚠️ no `change_logs` | Sets `is_blacklisted`, `blacklist_reason`, `blacklisted_by`, `blacklisted_at`, `blacklist_notes`. |
| Genie/Chat | `pages/ChatAssistant.tsx` line 170 | AI-driven `update(data)` | ⚠️ activity only | Arbitrary partial update, no diff, no reason, no permission check. |
| Bulk import update | `lib/maidImport.ts` | mass upsert | ❌ no per-field log | Updates by phone/aadhaar match. |

**Field-coverage mismatches (maids):**

DB columns NOT editable anywhere via UI (or only via Register / Import):
- `available_now`, `available_from`, `joining_urgency`, `already_working`, `current_salary`, `salary_negotiable` (Register Step 3 only)
- `worker_type`, `partner_*` (CoupleWizard only on registration; **no edit surface**)
- `referral_source_type`, `referral_entity_id`, `agency_name`
- `pet_types_handled`, `partner_documents`
- `times_shared`, `times_shortlisted`, `times_hired` (counters — should not be editable, but no read-only contract documented)
- `maid_id` (display ID — currently editable via SectionEditDialog if surfaced; risky)
- `aadhaar_number` (editable through wizard but **not in change_logs sensitive flag**)
- `partner_skills_detailed`, `both_live_in`, `partner_aadhaar_number`, `partner_driving_license`, `partner_languages`

Editable fields with **no corresponding view** in `MaidProfile`:
- `divorce_notes` (editable in dialog, not rendered)
- `lead_source_detail` (editable, weakly displayed)
- `acquisition_cost` (wizard only)

### 1.2 Clients

| Surface | File | Pattern | Audit? |
|---|---|---|---|
| Quick edit (modal) | `EditClientDialog.tsx` | giant modal (~40 fields) | ✅ |
| Section edit | `SectionEditDialog` from `ClientProfile` | scoped modal + reason | ✅ |
| Services inline | `ClientProfile.tsx` line 98 | direct `update({services_needed})` | ❌ no log, no reason |
| Pipeline stage | inside `EditClientDialog` + `StageReasonDialog` | reason captured | partially logged |
| Blacklist | `BlacklistDialog` | dialog | ⚠️ |
| Replacement counters | `Replacements.tsx` | direct update on assign | ❌ |
| Genie/Chat | `ChatAssistant.tsx` line 163 | AI partial update | ⚠️ |
| Soft delete | `Clients.tsx`, `ClientProfile.tsx` | confirm + update | ⚠️ |

**Missing edit coverage (clients):**
- `max_replacements`, `replacements_used` — only modifiable via auto-side-effect
- `last_activity_at` — auto-touched by `logActivity`
- `blacklist_*` fields — only via BlacklistDialog (no edit-after)
- `pref_locations` editable in dialog but as array of free-text, no structured city/area

### 1.3 Contracts

| Surface | File | Pattern |
|---|---|---|
| Create | `CreateContractDialog.tsx` | wizard-ish modal |
| Renew | `RenewContractDialog.tsx` | dedicated modal that creates a new contract row with `renewal_of` |
| Auto-complete | `pages/Contracts.tsx` line 207 | `update({status:'completed'})` when end_date passes |
| Cancel | (currently inside ContractsList) | sets `status='cancelled'`, `cancelled_at`, `cancel_reason` |
| Edit | **NONE** | There is no canonical edit dialog for an active contract. To change `total_fee`, `replacements_allowed`, `trial_days`, `notes`, etc., the user has no direct UI; can only Renew or Cancel. |

**Critical gap:** Contracts are functionally immutable in the UI today. Any error in fee, dates, replacements_allowed, or template_type cannot be corrected without raw SQL.

`change_logs` is NOT written for contract updates.

### 1.4 Client Requirements

| Surface | File | Pattern |
|---|---|---|
| Add/Edit | `ClientRequirementsManager.tsx` (1617 lines) | shared create+edit dialog |
| Pipeline stage | inline `Select` in the same manager + `StageReasonDialog` | inline + dialog |
| Assign maid | `AssignmentManager` / Replacements | direct update |
| Field count | ~35 fields including structured hiring_address_* and pet_counts |

Strengths: shared create/edit dialog (consistent).
Weaknesses: monolith (1.6k LOC), no audit logging on requirement edits, no reason capture on most field changes (only stage changes).

### 1.5 Replacements

`pages/Replacements.tsx` (911 LOC).

- Create request: direct insert into `replacement_requests` (a table not shown in schema sample — separate from `client_replacements` which is the legacy table). **Both tables exist.**
- Status transitions: direct `update({status, timeline})`. No `change_logs`.
- Side-effects on assign: writes to `client_requirements.assigned_maid_id` and `contracts.replacements_used` — none audited.

**Risk:** double-write of `replacements_used` is possible if the user opens the assign dialog twice (no idempotency guard, no optimistic locking).

### 1.6 Payments (`contract_payments`)

- Add: direct insert in `ContractPayments.tsx`.
- Delete: `useDeleteConfirm` (recently added).
- **Edit:** none. A wrong amount/mode/transaction_id forces delete + re-add (which loses created_at and breaks any downstream reconciliation).
- No `change_logs`, no activity logging.

### 1.7 Revenue (`RevenueTracker`)

- Create + delete only (delete now confirmed).
- No edit surface, no audit log.

### 1.8 Tasks (`manual_tasks`)

`ManualTaskDialog.tsx` (586 LOC) is shared create+edit. Completion is one-click direct update from `pages/Tasks.tsx`. No `change_logs`. Reminder updates from `TaskNotificationBell` mutate `is_overdue` silently.

### 1.9 Admin vocab entities

`pipeline_stages`, `lost_reasons`, `hold_reasons`, `lead_sources`, `salary_presets`, `cuisines`, `dishes`, `custom_skills`, `religions`, `communities`, `genders`, `marital_status`, `service_categories`, `cities`, `areas`, `countries`.

Pattern: inline editable rows with name/sort_order. No `change_logs`. No cascading rename audit even though `AdminSettings.tsx` performs **multi-table propagation** of renames across `maids`, `clients`, `client_requirements` — these mass updates are entirely unlogged and irreversible.

---

## 2. Field Coverage Matrix (high-level)

| Entity | DB cols | Editable somewhere | Editable in canonical edit | Logged to change_logs | Read-only counters |
|---|---:|---:|---:|---:|---|
| maids | ~80 | ~55 | ~30 (dialog) / ~40 (wizard) — different sets | ~30 | times_shared/shortlisted/hired |
| clients | ~70 | ~50 | ~40 | ~38 | replacements_used, last_activity_at |
| contracts | ~30 | 5 (create only) + 3 (cancel/renew) | 0 post-create | 0 | replacements_used |
| client_requirements | ~35 | ~30 | ~30 | 0 (stage only via reason dialog, not as field log) | — |
| client_replacements | 13 | ~6 | ~6 | 0 | — |
| contract_payments | 8 | 4 (create) | 0 post-create | 0 | — |
| manual_tasks | ~18 | ~14 | ~14 | 0 | — |
| revenue_entries | — | create+delete only | 0 | 0 | — |
| admin vocabs | name+sort+flags | yes | yes | 0 | — |

---

## 3. Form Architecture

- **No React Hook Form.** `components/ui/form.tsx` exists (shadcn shell) but the only place it's imported is itself.
- **No Zod / Yup.** Validation is hand-coded `if (!form.name) toast(...)` per dialog, often inconsistent (Step1Identity validates phone format; EditMaidDialog does not).
- **State model:** every edit dialog does `const [form, setForm] = useState({ ...record })` and a single `u(key, value)` helper. Re-fetched record after parent refresh does NOT re-seed local state in some dialogs (only `EditClientDialog` has an explicit `useEffect(() => setForm({...client}), [client])`; `EditMaidDialog` does not — stale state risk if parent prop changes while dialog is open).
- **Dirty tracking:** ad-hoc — each dialog re-implements `getChanges()` by comparing string-coerced values. This is **lossy** for arrays, JSONB, dates (`Date` objects vs ISO strings), and booleans (`false` vs `""`).
- **Autosave:** none.
- **Reset behavior:** inconsistent — some dialogs reset on close, some on open, some never.
- **Uncontrolled inputs:** several `<Input defaultValue=...>` patterns in admin managers — values can desync from React state.
- **Controlled enums:** Select options are sometimes hard-coded constants (`LOST_REASONS` in EditClientDialog), sometimes DB-driven (`pipelineStages` prop), sometimes both — same field can render different option sets depending on entry surface.

---

## 4. Data Consistency Risks (ranked)

1. **Two edit paths per maid with different field sets** — saving in one wipes context for fields only visible in the other (because `setForm({...maid})` snapshots a stale `maid` and writes only the listed columns; OK now because `.update()` is partial, but rapid switching between dialog and wizard while data is in flight is a silent overwrite vector).
2. **No optimistic locking anywhere.** No `updated_at` precondition. Two users editing the same maid both win-on-write.
3. **Genie/Chat partial updates** bypass every dialog's validation and audit. AI-extracted JSON is fed directly to `.update()`.
4. **Replacement double-counting** — `replacements_used` increment is not idempotent.
5. **Admin vocab renames** silently rewrite thousands of rows across multiple tables with no log and no rollback.
6. **Counter columns** (`times_*`, `replacements_used`, `views_count`) are technically writable from any authenticated client.
7. **Boolean/null normalization** inconsistencies — `getChanges()` treats `false` and `""` as different but `update()` writes `null`. Result: change_logs records spurious diffs.
8. **JSONB fields** (`skills`, `cook_details`, `pet_counts`, `status_history`) are diffed by `String()` which always reports "changed" even when semantically identical.
9. **No permission check before mutation** — RoleGuard hides buttons but every authenticated client can call `supabase.from('maids').update(...)` directly.
10. **Auto status transitions** (Contracts auto-complete loop on every page mount) can race with manual cancels.

---

## 5. Audit / History Integration

| Source | Writes change_logs | Captures reason | Captures before/after | In timeline UI |
|---|---|---|---|---|
| EditMaidDialog | ✅ ~30 fields | ✅ | ✅ string-coerced | ✅ ChangeLogViewer |
| EditMaid wizard | ✅ | ✅ | ✅ | ✅ |
| EditClientDialog | ✅ ~38 fields | ✅ | ✅ | ✅ |
| SectionEditDialog | ✅ generic | ✅ | ✅ | ✅ |
| BlacklistDialog | ❌ | reason field exists but written only to `blacklist_reason`, not change_logs | partial | ❌ |
| Inline status flips | ❌ | ❌ | ❌ | only activity_logs |
| Requirements stage | partial (StageReasonDialog stores reason in `pipeline_reason`, not change_logs) | yes | no | no |
| Contracts | ❌ | ❌ | ❌ | ❌ |
| Payments | ❌ | ❌ | ❌ | ❌ |
| Tasks | ❌ | ❌ | ❌ | ❌ |
| Replacements | ❌ | reason as a column, not as a diff | ❌ | activity only |
| Admin vocab + propagation | ❌ | ❌ | ❌ | ❌ |
| Genie/Chat | ❌ | ❌ | ❌ | activity only |
| Bulk import | ❌ | ❌ | ❌ | import_logs |

**Conclusion:** `change_logs` covers only maid/client edits made through the 4 sanctioned surfaces. Everything else is invisible to the change-history UI. Sensitive fields (aadhaar, phone, salary, contract fee, replacement counters) can change with no auditable trace.

---

## 6. Permission Model

Frontend: `usePermissions`, `useUserRole`, `RoleGuard` — used to hide buttons. Roles: Admin, Manager Head, Manager, Caller.

Database: every business table has `Auth can manage X` policy = `USING (true) WITH CHECK (true)` for `authenticated`. **There is no DB-level RBAC.** Any logged-in user can:
- mutate any maid/client field including `is_blacklisted`, `times_hired`
- delete (soft) any record
- insert/update/delete contracts, payments, replacements
- rename admin vocabs

Frontend role checks are bypassed by:
- the Genie chat (no role gate inside `pages/ChatAssistant.tsx` update branch)
- direct devtools access
- DEV_BYPASS_AUTH (intentional in dev)

Dangerous editable fields with no real guard:
- `maids.is_blacklisted`, `blacklisted_by`, `blacklisted_at`
- `clients.contract_offer_amount`, `payment_screenshot_url`
- `contracts.total_fee`, `advance_amount`, `replacements_allowed`
- `contract_payments.amount`
- `maids.maid_id` (display ID)
- `maids.aadhaar_number`

---

## 7. UX Consistency Issues

- **Edit entry points:** sometimes a pencil icon, sometimes "Edit" text button, sometimes the whole card is clickable, sometimes only a kebab menu. No conventions.
- **Save flows:** some dialogs save then close; some save → reason → close; some inline saves give no feedback at all (status select).
- **Reason capture:** asked only on canonical maid/client edits. Stage changes capture reason via a different dialog (`StageReasonDialog`). Blacklist captures reason inline. No consistency.
- **Mobile:** giant modals (`EditClientDialog`, `EditMaidDialog`, `ClientRequirementsManager`) are `max-w-2xl max-h-[85vh] overflow-y-auto` — usable on phone but field labels and selects overflow on narrow viewports.
- **Keyboard:** no consistent Cmd+S to save. Enter inside text fields sometimes submits, sometimes adds newline (inconsistent Input vs Textarea).
- **Accessibility:** missing `aria-describedby` on most error toasts; reason dialog has no required-field indication beyond the asterisk.
- **Cancel behavior:** some dialogs warn on dirty close, most don't — closing the maid dialog with unsaved changes silently discards them.

---

## 8. Recommended Operational Field Grouping (target taxonomy)

For each entity, future editor should organise fields into stable sections:

**Maid**
1. Identity — name, phone, alt_phone, email, photo, maid_id (read-only), aadhaar_number (sensitive)
2. Personal — DOB/age, gender, religion, community, marital_status, marriage_anniversary, languages
3. Address — flat, building, landmark, area, city, state, pincode, native_place
4. Work — services, primary_service, skills per service, cook_details, work_type, work_hours, start/end time, worker_type, pet_friendly/types_handled
5. Availability — available_now, available_from, joining_urgency, already_working, current_salary
6. Financial — salary_min, salary_max, salary_expectation (legacy), salary_negotiable
7. Verification — documents, partner_documents, aadhaar status
8. Acquisition — lead_source, lead_source_detail, referred_by_*, agency_name, acquisition_cost
9. Couple / Partner — partner_* group (only when worker_type=couple)
10. Operational — status, is_blacklisted + blacklist_*, divorce_notes
11. Internal Notes — caller_notes
12. Counters (read-only) — times_shared/shortlisted/hired

**Client**
1. Identity, 2. Personal, 3. Address, 4. Requirements summary (linked), 5. Preferences (pref_*), 6. Commercial (contract_offer, ready_to_pay, payment_*), 7. Pipeline (stage, lost/hold reason, enrolled_status), 8. Lifecycle (contract_start/end, max_replacements/used), 9. Acquisition (lead_source, lead_source_detail), 10. Operational (status, blacklist), 11. Notes, 12. Counters.

**Contract / Requirement / Replacement / Payment / Task** — see section 1.

---

## 9. Recommended Future Architecture (design only)

### 9.1 Goals
- One canonical editor per entity, accessed identically from list, profile, and chat.
- Section-level save (independent autosave per group).
- Inline pencil on any displayed field opens a focused single-field editor.
- All edits go through one mutation pipeline that: diffs → validates → checks permission → mutates → writes `change_logs` → emits activity → invalidates queries.
- Mandatory reason on configured sensitive fields, optional on others.
- Permission-aware rendering AND DB enforcement.

### 9.2 Building blocks
- `useEntityEditor(entity, id)` — fetch + form state + dirty diff + RHF + Zod schema per entity.
- `<EntityField name="..." />` — generic field that consults the per-entity registry (already partially built in `src/lib/filters/registries/*`) for label, type, options, sensitivity, permission.
- `<SectionCard>` with per-section save, dirty indicator, inline pencil, change highlight.
- `mutationPipeline.save({entity, id, patch, reason})` — single function used by dialogs, chat, inline edits, and replacement/contract flows.
- DB-side: per-table RLS expanded via `has_role()` security definer; trigger on every business table inserts into `change_logs` automatically from `OLD` vs `NEW` (server-authoritative audit, eliminates client trust).

### 9.3 UX
- Salesforce-style: read mode is the default; pencil per field flips that field (or section) into edit; Esc cancels; Enter saves single-field; Cmd+S saves section.
- Changed fields stay highlighted until refresh.
- Sticky "X unsaved changes — Save / Discard" footer per section.
- Sensitive fields require confirm + reason in the same flow (no second dialog).

### 9.4 Mobile
- Section editor becomes a full-screen sheet on `< md`.
- Inline pencil expands inline rather than opening a modal.

---

## 10. Performance Risks

- `ClientRequirementsManager` (1.6k LOC) re-renders the entire form on every keystroke; uncontrolled select watchers.
- `EditClientDialog` re-renders all sub-managers (`ClientRequirementsManager`, `AssignmentManager`, `SharePipelineView`) every state change because they're rendered as siblings.
- Image upload in maid wizard is synchronous to save — large photos block the save click.
- Diffing via `String(form[f]) !== String(maid[f])` runs on every render for ~30-40 fields — cheap individually, but combined with sub-managers' own renders this stutters on mid-range phones.
- No memoization of Select option lists fetched from vocab tables; `loadReasons()` re-runs every time `open` flips.
- No optimistic UI — every save waits for round-trip then full refetch.

---

## 11. Reusable Opportunities (already in repo)

- `SectionEditDialog` — already implements the diff + reason + change_log pattern generically. **This is the closest existing primitive to the target architecture** and should be the seed for the canonical editor.
- Field registries in `src/lib/filters/registries/` (maids, clients, contracts, requirements, replacements) already describe fields with category, type, vocab source. **Reuse these as the schema source for the new editor.**
- `useGlobalData`, `useFieldOptions`, vocab hooks — already centralised; new editor should consume them, not refetch.
- `ChangeReasonDialog`, `DeleteConfirmDialog`, `useDeleteConfirm` — keep, integrate into pipeline.
- `ChangeLogViewer` — keep, extend to all entities once writes are universal.

---

## 12. Recommended Phased Migration Plan

| Phase | Scope | Risk |
|---|---|---|
| **EDIT.1** | Build canonical `useEntityEditor` + `<EntityField>` driven by registries. Wire only **Maids → Personal section** as pilot. Keep all existing dialogs alive. | low |
| **EDIT.2** | Migrate remaining Maid sections one at a time. Retire `EditMaidDialog` when parity reached. Leave `EditMaid.tsx` page as fallback. | medium |
| **EDIT.3** | Migrate Clients (identity, address, pref, commercial). Retire `EditClientDialog`. | medium |
| **EDIT.4** | Add Contract edit (currently missing) + Payment edit. New surface, low regression risk. | low |
| **EDIT.5** | Requirements — collapse 1.6k LOC manager into registry-driven sections. | high (1.6k LOC) |
| **EDIT.6** | Replacements + Tasks. | medium |
| **EDIT.7** | DB-side audit trigger + RLS-by-role. Removes dependence on client to write change_logs. | high (DB migration) |
| **EDIT.8** | Genie/Chat re-routed through the same `mutationPipeline.save()`. | medium |
| **EDIT.9** | Admin vocab propagation logged + reversible. | medium |
| **EDIT.10** | Optimistic locking via `updated_at` precondition. | medium |

### Do NOT refactor yet
- Wizards for **registration** (Register.tsx, ClientRegistrationWizard) — these are create flows, separate concern, recently stabilised.
- `BlacklistDialog`, `StageReasonDialog`, `ShareWithClientDialog` — specialised UX, keep until pipeline absorbs them.
- `CreateContractDialog`, `RenewContractDialog` — create/renew, not edit. Edit of contracts is the new gap to fill (EDIT.4), not a refactor.
- Admin vocab managers — visually small, but rename propagation must be re-architected as a backend migration job, not a UI refactor. Defer to EDIT.9.

---

## 13. Deliverables produced
- This document: current architecture map, per-entity edit matrix, missing-field matrix, risks, reusable primitives, phased plan, and what NOT to touch.

## 14. Open questions for product/ops
1. Should Genie be allowed to mutate without a reason, or always synthesise one?
2. Are admin vocab renames truly cascading (rewrite all dependent rows) or should they become aliasing (keep old values, map at read time)?
3. Which fields are "sensitive" (require reason)? Proposed minimum: salary_*, contract financials, blacklist_*, aadhaar_number, phone, status, pipeline_stage, contract dates, replacement counters.
4. Optimistic locking: silent retry, or hard conflict prompt?
5. Should `change_logs` be append-only at DB level (revoke UPDATE/DELETE on the policy)? Currently no UPDATE/DELETE policies exist → effectively append-only by omission, but should be explicit.
6. Counter columns (`times_*`, `views_count`) — move to DB triggers and remove client write capability?
