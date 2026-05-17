# Kaamvali CRM — Full System State Snapshot
_Prepared before Phase C.2 (Shared Enterprise Filter + List Engine)_
_Date: 2026-05-17_

> Purpose: consolidate the **actual** state of the codebase so Phase C.2 reuses what exists, deprecates what is duplicated, and avoids touching load-bearing modules without intent.

---

## 1. Last Major Implementation Phases

### Phase A — Foundation (Auth, Profiles, Maid/Client CRUD)
- **Goal:** baseline CRM with maid + client entities, auth, role-based gating.
- **Built:** `useAuth`, `ProtectedRoute`, `RoleGuard`, `useUserRole`, `profiles` table, basic `maids` / `clients` tables, registration wizards.
- **Architecture:** Supabase + RLS (permissive, role enforced client-side), React Router routes wrapped in `ProtectedRoute`.
- **Compromise:** RLS is `using true` on most tables — security relies on UI guards + `RoleGuard`.
- **Deferred:** real row-level RLS per role/ownership, server-side ownership filtering.

### Phase B — Operational Modules (Contracts, Replacements, Tasks, Revenue, Pipeline)
- **Goal:** post-acquisition lifecycle.
- **Built:** `contracts`, `contract_payments`, `replacement_requests`, `manual_tasks`, `revenue_entries`, `pipeline_stages`, `profile_shares`.
- **Triggers:** `sync_contract_side_effects` (requirement → matched, revenue auto-entry), `enforce_task_assignment_rules`, `enforce_blacklist_admin_only`, `generate_maid_id`, `generate_client_id`.
- **Components:** `ContractsList`, `CreateContractDialog`, `RenewContractDialog`, `ReplacementTracker`, `ContractPayments`, `SharePipelineView`.
- **Compromise:** task lifecycle is mostly status-string driven (no FSM); replacement counters not yet decremented on cancellation.
- **Deferred:** realtime task channel, snooze/recurring tasks, replacement deadline reminders.

### Phase B.5 — Global Modules + Admin Settings
- **Goal:** DB-driven dropdowns (services, skills, religions, cuisines, locations, lead sources, hold/lost reasons, salary presets, pipeline stages).
- **Built:** `useGlobalData`, `useFieldOptions`, `useSkills`, `useLeadSources`, `useSalaryPresets`, `useServiceCategories`, `GlobalModulesManager`, `OptionsManager`, `ReasonsManager`, `PipelineStagesManager`, `SalaryPresetsManager`, `LeadSourcesManager`, `ExportFieldsManager`.
- **Limitation:** some legacy components still import from `src/data/fieldDefaults.ts` / `src/data/serviceSkills.ts` as fallback.

### Phase B.6 — Profile Engine (DB-driven)
- **Goal:** admin-configurable maid/client profile layout.
- **Built:** `profile_sections`, `profile_fields`, `useProfileConfig`, `DynamicProfile`, `ProfileHero`, `ClientHero`, `KVBlock`, `ClientKVBlock`, `SkillGroups`, `SectionEditDialog`, `profileFieldResolver.ts`.
- **Compromise:** field renderers still hardcoded per `display_type` enum; couple/partner block bypassed via `CoupleCard`.

### Phase B.7 — Import / Export Engine
- **Goal:** CSV import/export with mapping, dedupe, history.
- **Built:** `MaidImport`, `ClientImport`, `ImportExport`, `FieldMappingStep`, `DuplicateModeSelect`, `ImportHistory`, `ExportFieldsManager`, `ExportJobsHistory`, `process-export` edge function, `import_logs`, `export_jobs`, `exports` storage bucket.
- **Compromise:** `exports` bucket is private but signed URLs not consistently regenerated; export field profiles stored as JSON in `company_settings`.
- **Deferred:** progress UI, row-level masking by role on export.

### Phase B.8 — Match Engine + Suggested Matches
- **Goal:** hybrid hard-filter + weighted soft scoring.
- **Built:** `MatchEngine`, `MatchEnginePage`, `useSuggestedMatches`, `SuggestedMaids`, `matchScoring.ts`.
- **Limitation:** scoring runs fully client-side after a broad fetch; no server-side prefilter beyond service+status.

### Phase B.9 — Genie AI + Activity Logs + Messaging
- **Built:** `genie-chat` edge fn, `ChatAssistant`, `FloatingChatButton`, `GenieCommandBar`, `chatParser`, `activityLogger`, `activity_logs`, `change_logs`, `message_logs`, `reminder_logs`, `send-reminders` edge fn, `BulkCampaignDialog`, `WhatsAppMessageDialog`.

### Phase C.0 — Replacement v2, Contracts v2, Revenue Tracker
- Trigger-driven side effects, `ContractTimeline`, `RevenueTracker`, dashboard analytics tabs.

### Phase C.1 — Filter Engine Core (in progress)
- **Goal:** typed FieldRegistry + QueryBuilder + `useEntityList`.
- **Built:** `src/lib/filters/types.ts`, `src/lib/filters/queryBuilder.ts`, `src/lib/filters/registries/maidsRegistry.ts`, `src/hooks/useEntityList.ts`.
- **Limitation:** only **maidsRegistry** exists; no shared FilterBar / DataTable / SavedViews; `FilterConditionBuilder` predates the registry and is decoupled.
- **Deferred (now C.2 scope):** shared FilterBar UI, DataTable, column registry, saved views, server-side sort/pagination on all list pages.

### Phase D.0 — Dashboard Stabilization, Dev Bypass, EditMaid guard
- DEV_BYPASS_AUTH for dev velocity, dashboard date scoping fixes, `EditMaid` UUID guard.

### Phase D.1 — QA Center + Operational Simulation Pack (current)
- `qa_issues`, `/qa-center`, `PHASE_D1_SYSTEM_TEST_CHECKLIST.md`, `PHASE_D1_OPERATIONAL_SIMULATION_PACK.md`.

---

## 2. Current Core Engines Map

| Engine | Module(s) | Status |
|---|---|---|
| Filter engine (typed) | `src/lib/filters/*` | **Partial** — types + builder + 1 registry |
| Filter UI (legacy) | `components/shared/FilterConditionBuilder.tsx` | Legacy, used by Explorer / MaidList |
| Query engine | `useEntityList` + `buildListQuery` | Maids only |
| Role / permission | `useUserRole`, `usePermissions`, `RoleGuard`, `role_permissions` table | Stable, RLS still permissive |
| Profile engine | `useProfileConfig`, `DynamicProfile`, `profile_sections/fields` | Stable |
| Import/export | `lib/maidImport.ts`, `lib/clientImport.ts`, `lib/importParse.ts`, `lib/exportFields.ts`, `process-export` fn | Stable, masking pending |
| Logs/audit | `lib/activityLogger.ts`, `activity_logs`, `change_logs`, `ChangeLogViewer`, `ChangeReasonDialog` | Stable |
| Replacement | `replacement_requests`, `ReplacementTracker`, `Replacements` page | Partial — counters not auto-synced |
| Match engine | `MatchEngine`, `matchScoring`, `useSuggestedMatches` | Client-heavy |
| Tasks/reminders | `manual_tasks`, `useTasksData`, `TaskCalendarView`, `TaskCard`, `TaskNotificationBell`, `send-reminders` fn | Stable; no realtime |
| Revenue/contracts | `contracts`, `contract_payments`, `revenue_entries`, `ContractsList`, `RevenueTracker`, trigger `sync_contract_side_effects` | Stable |
| Activity tracking | `activityLogger`, `activity_logs`, `RemindersActivity` page | Stable |
| Global data | `useGlobalData`, `useFieldOptions`, `GlobalModulesManager` | Stable |

---

## 3. Data Flow Map (key pages)

```text
MaidList
  page → useEntityList(maidsRegistry) [partial — old client filters still active]
       → FilterConditionBuilder (legacy)
       → supabase.from('maids') via QueryBuilder
       → MaidCard / table rows
       → BlacklistWarningDialog, ShareWithClientDialog

Clients
  page → direct supabase.from('clients') [NOT using useEntityList yet]
       → useGlobalData for filters
       → ClientHero / ClientKVBlock
       → CreateContractDialog, EditClientDialog

Contracts
  page → direct supabase.from('contracts').select(... clients(...), maids(...))
       → ContractsList, ContractTimeline, ContractPayments
       → CreateContractDialog / RenewContractDialog

Replacements
  page → direct supabase.from('replacement_requests')
       → ReplacementTracker

Dashboard
  page → tab components (OverviewTab/ClientTab/MaidTab/InsightsTab)
       → each tab issues its own scoped queries with date filter
       → StatCard

Tasks
  page → useTasksData → manual_tasks
       → TaskCalendarView, TaskCard, ManualTaskDialog

Import/Export
  page → ImportExport → MaidImport/ClientImport
       → lib/importParse + lib/maidImport/clientImport
       → process-export edge fn → exports bucket → ExportJobsHistory
```

**Pattern observation:** only MaidList consumes the new query layer. Every other list page issues bespoke Supabase calls with local `useState` filters.

---

## 4. Hardcoded vs Dynamic Matrix

| Area | State |
|---|---|
| Services, skills, religions, communities, cuisines, dishes | **Fully dynamic** (DB) |
| Locations (countries/states/cities/areas) | Fully dynamic |
| Lead sources, hold/lost reasons, pipeline stages, salary presets | Fully dynamic |
| Profile sections/fields | Fully dynamic |
| Export field profiles | Dynamic (stored in `company_settings.export_field_profiles`) |
| Role permissions | Dynamic (`role_permissions`) |
| Pipeline stage categories (`active/closed/lost`) | Hardcoded enum in code |
| Task types / reminder categories | Hardcoded string unions |
| Contract `fee_type`, `template_type`, `status` | Hardcoded |
| Replacement `reason`, `status`, `priority` | Hardcoded |
| Dashboard date presets (Today/7d/30d/AllTime) | Hardcoded |
| Match engine weights | Hardcoded in `matchScoring.ts` |
| Field registries | **Partially dynamic** — only `maidsRegistry` exists |
| Filter UI | Legacy `FilterConditionBuilder` (works against ad-hoc field maps, not the registry) |
| Dev bypass auto-login | Temporary (gated to `import.meta.env.DEV`) |

---

## 5. Reusable Component Inventory

| Component / hook | Type | Status |
|---|---|---|
| `SearchableSelect`, `SearchableSelectWithAdd`, `SmartSelect`, `SmartCombobox` | inputs | Stable |
| `LocationCascade`, `AddressBlock`, `PhoneWithCountry`, `DOBAgeInput`, `ChipInput` | inputs | Stable |
| `ServiceSelector`, `SkillSelector`, `PrimaryServiceSelector`, `CuisinePicker`, `SalaryRangeSelector`, `WorkTypeHoursSelector`, `TimingSelector` | domain inputs | Stable |
| `BlacklistDialog`, `BlacklistWarningDialog`, `StageReasonDialog`, `ChangeReasonDialog`, `DeleteConfirmDialog`, `DuplicateDetectedDialog`, `SectionEditDialog` | dialogs | Stable |
| `ContractsList`, `CreateContractDialog`, `RenewContractDialog`, `ContractTimeline`, `ContractPayments`, `ReplacementTracker`, `SharePipelineView`, `AssignmentManager`, `MatchEngine`, `SuggestedMaids` | domain panels | Stable |
| `FilterConditionBuilder` | filter UI | **Legacy** — migration candidate |
| `useEntityList`, `buildListQuery`, `FieldRegistry` types | query layer | **Experimental** — only Maids wired |
| `useGlobalData`, `useFieldOptions`, `useSkills`, `useLeadSources`, `useSalaryPresets`, `useServiceCategories` | data hooks | Stable |
| `usePermissions`, `useUserRole` | RBAC | Stable |
| `useTasksData`, `useSuggestedMatches` | domain hooks | Stable |
| `DynamicProfile`, `ProfileHero`, `ClientHero`, `KVBlock`, `ClientKVBlock`, `SkillGroups`, `CoupleCard` | profile renderers | Stable |
| `StatCard`, `DashboardFilters`, tab components | dashboard | Stable |
| Reusable **DataTable** | — | **Missing** |
| Reusable **FilterBar** bound to registry | — | **Missing** |
| Reusable **SavedViews** | — | **Missing** |
| Reusable **BulkActions** toolbar | — | **Missing** (selection mode is per-page) |
| Reusable **ColumnRegistry** | — | **Missing** |

---

## 6. Database / Architecture Dependencies

**Critical tables:** `maids`, `clients`, `client_requirements`, `contracts`, `contract_payments`, `replacement_requests`, `revenue_entries`, `profile_shares`, `manual_tasks`, `profiles`, `role_permissions`.

**Relationship chains (no FK constraints — convention only):**
```
clients ─< client_requirements ─< contracts ─< contract_payments
                              └─< profile_shares ─< replacement_requests
                              └─ assigned_maid_id → maids
contracts.maid_id → maids; contracts.client_id → clients
replacement_requests.contract_id → contracts; .current_maid_id/.new_maid_id → maids
revenue_entries.entity_id → polymorphic (contract/replacement/manual)
manual_tasks.entity_id → polymorphic (client/maid/contract/requirement)
```

**Dependency hotspots:**
- `sync_contract_side_effects` trigger silently mutates `client_requirements`, `clients`, `maids`, `revenue_entries` on contract insert/update. Any change to contract status logic must consider this.
- `generate_maid_id` / `generate_client_id` rely on `services[1]` / `location` shape — fragile on import.
- `profile_shares.status_history` is a JSONB ledger consumed by `SharePipelineView`.
- Pipeline stage names are matched by `ilike '%hire%'` inside the trigger — renaming a stage breaks contract → requirement sync.

**Dangerous coupling:**
- Dashboard tabs duplicate scoping logic per tab; changing date semantics requires touching multiple files.
- `FilterConditionBuilder` defines its own field shape — drift risk vs. `FieldRegistry`.

---

## 7. Performance + Tech Debt Snapshot

**Bottlenecks**
- MaidList: still pulls broad pages then filters client-side for some chips.
- Match engine: full fetch then in-memory scoring.
- Dashboard: N tab queries fire in parallel without shared cache key.

**Temporary client-side logic**
- Quick filters (`ServiceQuickFilter`, status pills) on MaidList/Clients.
- Sorting fallbacks in MaidList after server fetch.
- Selection-mode state stored in component, not URL.

**Render risks**
- Profile pages render every section unconditionally.
- `Explorer` loads up to 1000 rows by default (Supabase default cap).

**Indexes / RLS / Storage**
- No custom indexes verified beyond PKs/uniques — `maids(status, services)`, `clients(pipeline_stage)`, `contracts(end_date)`, `manual_tasks(due_date, status)` would help.
- RLS is `using true` on nearly every operational table.
- `exports` bucket is private but UI sometimes stores `file_url` rather than re-signing.
- PII masking on shared/public profiles not enforced server-side.

**Pending migrations**
- Server-side sort+pagination for Clients/Contracts/Replacements/Tasks.
- Realtime channel for tasks + replacement updates.

---

## 8. C.2 Readiness Analysis

### Reuse
- `src/lib/filters/types.ts`, `buildListQuery`, `useEntityList` — keep as the canonical query layer.
- `maidsRegistry` — pattern template for new registries.
- shadcn `Table`, `Pagination`, `Sheet`, `DropdownMenu` — DataTable primitives.
- `useGlobalData` / `useFieldOptions` — option providers for select-type filters.
- `usePermissions` — column/action visibility gating.

### Deprecate (after migration, not before)
- `FilterConditionBuilder` once a registry-bound FilterBar exists.
- Per-page bespoke filter `useState` blobs in MaidList, Clients, Contracts, Replacements, Tasks, Explorer.
- Ad-hoc `selectionMode` toggles — fold into shared DataTable bulk-action API.

### Do NOT touch
- `sync_contract_side_effects` and related triggers.
- `maid_id` / `client_id` generators.
- Profile engine (`profile_sections`/`fields`, `DynamicProfile`).
- Import/export pipeline (mid-stabilization).
- DEV_BYPASS auth wiring.

### Migration risks
- Replacing MaidList filters mid-flight: regressions in shortlist/share flows.
- Explorer relies on `FilterConditionBuilder`'s loose schema; converting requires a richer registry (joins, computed fields).
- Saved views need a new table (`saved_views`) with RLS keyed on `user_id` + optional `is_shared`.

### Hidden assumptions
- All list queries assume `deleted_at IS NULL` is handled by registry `baseFilter` — currently only Maids does this; Clients/Contracts use ad-hoc `.is('deleted_at', null)` calls.
- Status strings are lowercase in DB but several UI components compare against title-case.
- `pipeline_stage` values are free text on `client_requirements`/`clients` — registry must treat as `select` sourced from `pipeline_stages` table, not enum.

---

## 9. Recommended Execution Plan — Phase C.2

**Guiding principle:** ship the shared engine behind MaidList first (it is already partially migrated), then convert one page per PR.

1. **Registry expansion** — author registries for `clients`, `contracts`, `replacement_requests`, `manual_tasks`, `revenue_entries`. Add `baseFilter` for `deleted_at IS NULL` everywhere applicable. Add a `ColumnDef` extension to `FieldDef` for table rendering.
2. **Shared `DataTable<T>`** — generic table over `useEntityList`: column visibility, sort, pagination, empty/loading/error states, row click, bulk-select. No business logic inside.
3. **Shared `FilterBar`** — driven by `FieldRegistry.fields[].operators`; supports quick filters, advanced builder, search input. Replaces `FilterConditionBuilder` callers incrementally.
4. **`SavedViews`** — new `saved_views` table (`user_id`, `entity`, `name`, `filters`, `sort`, `columns`, `is_shared`) with RLS. UI in DataTable header.
5. **`BulkActions`** — toolbar component accepting an action descriptor list; selection state lives in DataTable.
6. **Page migration order**: MaidList (complete) → Clients → Contracts → Replacements → Tasks → Explorer (last, biggest surface).
7. **Telemetry** — log query timings to QA Center performance panel during rollout.
8. **Cleanup** — once a page is fully migrated, remove its local filter state and mark the old code paths in `FilterConditionBuilder` consumers for deletion in a follow-up PR.

**Exit criteria for C.2**
- All operational list pages render through `<DataTable registry={...} />`.
- One canonical `FilterBar`; `FilterConditionBuilder` removed or wrapped.
- Saved views work for at least Maids + Clients.
- No regression in MaidList shortlist/share/contract flows.
- p95 list query under registry+pagination ≤ 350 ms on seeded data.
