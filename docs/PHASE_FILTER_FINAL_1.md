# Phase FILTER.FINAL.1 — Operational Filter Completion + UX Polish

## Summary
Filter system is now operationally complete and UX-polished, with zero changes
to the underlying canonical architecture (registries, FilterBar, ValueEditor,
useEntityList, urlSync, queryBuilder all untouched at the engine level).

## New: Vocab Resolver
- `src/lib/filters/vocabResolver.ts` — `useVocabOptions(key)` hook + module
  cache (5 min TTL) backing every select/multi filter that needs DB-driven
  options. Supports: religions, communities, genders, pipeline_stages,
  lead_sources (+ maid/client variants), service_categories, cuisines,
  reason_catalog, hold/lost_reasons, marital_status, work_types, cities.
- `FieldDef.vocabSource` added in `types.ts` (additive, non-breaking).
- `ValueEditor` picks up `vocabSource` and renders options from DB with a
  Loading spinner. Static `options:[]` still works as fallback.

## Registry completions

### maids (new filters)
- **Vocab-bound**: gender, religion, community, marital_status, work_type,
  primary_service, services, lead_source
- **New**: address_city, address_area, languages, available_now,
  available_from, pet_friendly, times_hired
- **Deprecated** (hidden from Explorer picker): `work_area` (legacy free-text)

### clients (new filters)
- **Vocab-bound**: marital_status, work_type, services_needed, primary_service,
  pipeline_stage, pref_religion, lead_source
- **New**: address_city, address_area, pref_age_min/max, ready_to_pay,
  assigned_to, last_activity_at
- **Deprecated** (hidden): `location` (legacy free-text)

### requirements (brand-new registry)
File: `src/lib/filters/registries/requirementsRegistry.ts`. Wired into the
Explorer Requirements tab. Fields: service_type, work_type, hours_needed,
needs_worker_type, hiring_address_city/area, budget_min/max, status,
pipeline_stage, urgency, lead_heat, has_pets, need_by_date, created_at,
updated_at.

### contracts
- **Vocab-bound**: cancel_reason → reason_catalog
- Currency unit (`₹`) on total_fee

### replacements
- **Vocab-bound**: reason → reason_catalog
- Status / priority promoted to full select options instead of empty selects

## UX polish

### Chips
- New format: `{Label} {operatorWord} {value}` — e.g.
  - "Religion is Hindu"
  - "Experience between 2–5"
  - "Salary at least ₹25,000"
  - "Services includes Cook, Maid"
- `operatorWord()` in `discover.ts` translates `gte→at least`, `lte→at most`,
  `between→between/within`, `ilike→contains`, `in→is any of`, etc.
- Empty chips render as dashed-outline "placeholder" style; populated chips
  use solid primary-tinted style.
- Number chips include the field `unit` (₹ for currency).

### Picker / bar
- Empty state hint: "None yet — add one to narrow the list".
- Filter chip rail switches to horizontal scroll on mobile (`flex-nowrap
  overflow-x-auto sm:flex-wrap`), preventing line breaks on narrow viewports.
- ExplorerFilters: dropped the duplicate free-text "Location" input.
  Structured City/Area filters live in Add Filter below.

## Architecture preserved
- No changes to: `queryBuilder.ts`, `urlSync.ts`, `useEntityList`, FilterBar
  contract, FilterNode (not introduced), saved views, dashboard filters.
- Synthetic `clientOnly` filters still pass-through evaluated in `discover.ts`.
- All changes additive — existing URLs and saved filter snapshots keep
  working.

## Performance
- Vocab loaded once per session per key (module-level cache, 5 min TTL).
- No extra round-trips on filter re-renders.
- No changes to query keys or debouncing.

## Remaining (intentionally deferred)
- Per-chip operator picker (currently fixed by field type).
- Nested AND/OR groups, negation, query trees.
- Shared/team saved views, AI-assisted querying, full-text via Elasticsearch.
- `assigned_to` is still a text column; UUID/profiles wiring (Foundation.7)
  is a separate phase.

## Recommended stopping point
After this phase the operational filter UX is production-ready. Further work
should be **explicitly requested** as a new phase brief.
