# Phase FILTER.FINAL.1 — Operational Filter Completion + UX Polish

A focused, non-architectural pass to make the existing registry-driven filter system **operationally complete** and **UX-polished**, without introducing query trees, AND/OR groups, or AI querying.

## Scope (and non-scope)

**In scope**
- Add missing operationally meaningful filters to existing registries
- Hide/deprecate confusing duplicate fields from Explorer
- Replace hardcoded `options:[]` with DB-vocab-driven options
- Polish Add Filter UX, chips, empty states, mobile behavior

**Out of scope (do NOT touch)**
- FilterNode trees, nested AND/OR groups, operator picker expansion
- AI-assisted querying, saved-shared-team filters
- Query engine, `queryBuilder.ts` core, `urlSync.ts` serialization, `useEntityList` hook
- Saved views, dashboard filters, selection/bulk, QA metrics

## Plan

### 1. Vocab resolver (foundation for everything else)
Create `src/lib/filters/vocabResolver.ts` — a small hook/util that, given a vocab key (`religions`, `genders`, `pipeline_stages`, `lead_sources`, `communities`, `cuisines`, `service_categories`, `reason_catalog`, `hold_reasons`, `lost_reasons`, `work_types`, `marital_status` …), returns `{value,label}[]` from the DB tables (using existing `useGlobalData` hooks where possible).

Extend `FieldConfig` in `src/lib/filters/types.ts` with optional `vocabSource?: VocabKey` (additive, non-breaking). When `ValueEditor` sees a `select` field with `vocabSource`, it loads options dynamically. Hardcoded `options` remain supported as fallback.

### 2. Registry completions

**maidsRegistry**
- Convert to vocab: `gender → genders`, `marital_status → marital_status` (DB), `religion → religions`, `work_type → work_types`, `status` stays static (system enum)
- Add: `community` (vocab `communities`), `languages` (array-contains text), `lead_source` (vocab `lead_sources`), `availability` (`available_now` boolean + `available_from` date), `experience_years` already present ✓, `salary_min`/`salary_max` range, `address_city`/`address_area` (vocab cities/areas), `pet_friendly` boolean, `pet_types_handled` array, `times_hired` number
- Deprecate from Explorer (set `hiddenFromExplorer: true`): free-text `work_area` (replaced by structured `address_city/area`)

**clientsRegistry**
- Convert to vocab: `work_type`, `pipeline_stage → pipeline_stages`, `lead_type` static, status static
- Add: `lead_source` (vocab), `address_city`/`address_area` (vocab), `pref_religion` (vocab), `pref_age_min/max` range, `enrolled_status` ✓, `ready_to_pay` boolean, `assigned_to` text, `last_activity_at` date, `marital_status` (vocab)
- Deprecate from Explorer: free-text `location` (replaced by `address_city/area`)

**requirementsRegistry** (NEW — create `src/lib/filters/registries/requirementsRegistry.ts`)
- Fields: `service_type`, `work_type`, `pipeline_stage` (vocab), `urgency`, `status`, `needs_worker_type`, `budget_min/max`, `hours_needed`, `hiring_address_city/area` (vocab), `need_by_date`, `assigned_maid_id`, `has_pets`, `lead_heat`, `created_at`
- Register in `src/lib/filters/registries/index.ts` (if exists) so Explorer can select it

**contractsRegistry**
- Convert to vocab: `template_type` (if vocab exists, otherwise keep), `fee_type` static, `payment_mode` static
- Add: `expiry_window` synthetic (clientOnly select: expiring 30d / expired / active), `renewal_of` boolean (is_renewal), `cancel_reason` (vocab reason_catalog)

**replacementsRegistry**
- Convert to vocab: `reason → reason_catalog`, `status` static, `priority` static
- Add: `created_at` already ✓

### 3. UX polish (ValueEditor + FilterBar + chips)
File: `src/components/shared/filters/ValueEditor.tsx`
- Better grouping in Add Filter popover: group fields by `category` with sticky headers, icons aligned, hover state
- Stronger selected-state for active filters (border + bg)
- Empty state: "No filters yet — narrow your list by adding one" with primary CTA
- Replace technical operator labels: `gte → "at least"`, `lte → "at most"`, `between → "between"`, `ilike → "contains"`, `eq → "is"`, `in → "is any of"`, `contains → "includes"`, `overlaps → "any of"`
- Chip format helper: `{label} {operatorWord} {valueWord}` — e.g. "Religion is Hindu", "Experience between 2–5 yrs", "Salary at least ₹25k"
- Currency/number formatting in chip values (₹ for salary/budget, "yrs" suffix for experience/age)

File: `src/components/shared/FilterBar.tsx`
- Mobile: horizontal-scroll chip rail (`overflow-x-auto whitespace-nowrap snap-x`), larger tap targets (h-9 on mobile)
- Active filter count badge on Add Filter button
- Collapse/expand chip rail when >6 filters

### 4. Remove duplicate quick filters
File: `src/components/explorer/ExplorerFilters.tsx`
- Drop free-text `Location` input (now handled via structured city/area in Add Filter)
- Keep: Search, Service, Pipeline Stage, Contract Status, Date Range
- This removes the duplicate-location confusion

### 5. Performance & compat
- `vocabResolver` results cached via React Query (5min stale) — no extra round trips
- All additions are additive to existing registries → URL sync, saved views, deep links keep working
- `clientOnly` synthetic filters unchanged

## Technical details

```
src/lib/filters/
  types.ts                  ← add vocabSource?: VocabKey to FieldConfig
  vocabResolver.ts          ← NEW: useVocabOptions(key) hook
  registries/
    maidsRegistry.ts        ← edit
    clientsRegistry.ts      ← edit
    contractsRegistry.ts    ← edit
    replacementsRegistry.ts ← edit
    requirementsRegistry.ts ← NEW
    index.ts                ← register requirements (if exists)
src/components/shared/filters/
  ValueEditor.tsx           ← vocab loading, friendly operator words, chip formatter
  FilterChip.tsx            ← NEW (extracted): readable chip render
src/components/shared/
  FilterBar.tsx             ← mobile scroll, count badge, polish
src/components/explorer/
  ExplorerFilters.tsx       ← drop duplicate location input
```

No DB migrations — all vocab tables already seeded in Foundation.1.

## Deliverable
After implementation, a report at `docs/PHASE_FILTER_FINAL_1.md` covering:
- newly added filters per entity
- deprecated/hidden filters
- vocab integrations completed
- UX changes
- perf impact (none expected — vocab cached)
- remaining limitations
- recommended stopping point for filter dev

## Recommended stop after this phase
After FILTER.FINAL.1, the filter system is production-complete for operational use. Further work (operator picker, AND/OR groups, AI) should be **explicitly requested** with a separate phase brief — they are not needed to ship.
