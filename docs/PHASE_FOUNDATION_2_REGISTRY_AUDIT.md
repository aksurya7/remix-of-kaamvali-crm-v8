# Phase Foundation.2 — Schema → Registry → Filterability Audit

Generated: 2026-05-18
Scope: Maids, Clients, Requirements, Contracts, Replacements
Status: AUDIT ONLY — no code changes in this pass.

---

## 0. Executive Summary

| Entity            | DB columns | Registry fields | Coverage | Verdict |
|-------------------|-----------:|----------------:|---------:|---------|
| Maids             | ~70        | 18              | ~26%     | Operationally thin; missing identity, address, availability, blacklist meta, couple fields |
| Clients           | ~65        | 14              | ~22%     | Address/preference/lead-source layer completely absent from registry |
| Requirements      | ~45        | **0 (no registry)** | 0%   | **CRITICAL GAP** — backbone entity has no filter registry |
| Contracts         | ~30        | 17              | ~57%     | Best-shaped registry; main gap = renewal lineage + payment rollups |
| Replacements      | ~15        | 11              | ~73%     | Adequate; needs `assigned_caller`, SLA bucket |

Two structural defects dominate:
1. **Hard-coded `options: []` on `select` fields** — silently drifts from the now-seeded `is_system` vocabularies (`pipeline_stages`, `religions`, `lead_sources`, `genders`, `work_types`, `lost_reasons`, `hold_reasons`).
2. **Free-text vs structured address duplication** — `location` / `work_area` live alongside `address_city` / `address_area`. The registry exposes only the legacy free-text field, blocking cascade and locality-based reporting.

---

## 1. Form → DB → Registry Matrix

Legend: `✓` present · `✗` missing · `⚠` present but drifted/legacy · `—` n/a.
Operators column lists what the registry currently advertises (not the engine ceiling).

### 1.1 Maids (`public.maids`)

| Form Field            | DB Column                    | Registry Key       | Type            | Filterable | Hidden | Quick | Category    | Operators           | Source     | Notes |
|-----------------------|------------------------------|--------------------|-----------------|:---------:|:------:|:-----:|-------------|---------------------|------------|-------|
| Name                  | `name`                       | `name`             | text            | ✓ | ✗ | ✗ | Identity    | ilike               | inline     | OK |
| Phone                 | `phone`                      | `phone`            | text            | ✓ | ✗ | ✗ | Identity    | ilike, eq           | inline     | OK |
| Alt phone             | `alt_phone`                  | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Add for dedupe / outreach |
| Maid ID               | `maid_id`                    | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Add for lookup |
| Email                 | `email`                      | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Add (low priority) |
| Aadhaar               | `aadhaar_number`             | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Privacy-gated; admin-only |
| Gender                | `gender`                     | `gender`           | select          | ✓ | ✗ | ✗ | Personal    | eq                  | **hardcoded** | ⚠ should source `genders` table |
| DOB / Age             | `date_of_birth`, `age`       | `age`              | number          | ✓ | ✗ | ✗ | Personal    | gte, lte, between   | inline     | DOB not filterable; OK |
| Religion              | `religion`                   | `religion`         | text ⚠         | ✓ | ✗ | ✗ | Personal    | eq, ilike           | inline     | ⚠ should be `select` from `religions` |
| Community             | `community`                  | ✗                  | —               | ✗ | — | — | —           | —                   | —          | **Missing** — operational filter |
| Marital status        | `marital_status`             | `marital_status`   | select          | ✓ | ✗ | ✗ | Personal    | eq                  | **hardcoded** | ⚠ has no DB seed table; keep static or seed |
| Languages             | `languages` (text[])         | ✗                  | —               | ✗ | — | — | —           | —                   | —          | **Missing** — high-value match filter |
| Work area (free)      | `work_area`                  | `work_area`        | text            | ✓ | ✗ | ✗ | Work        | ilike               | inline     | ⚠ legacy; deprecate after cascade |
| Address city          | `address_city`               | ✗                  | —               | ✗ | — | — | —           | —                   | —          | **Missing** — canonical location |
| Address area          | `address_area`               | ✗                  | —               | ✗ | — | — | —           | —                   | —          | **Missing** — canonical sub-locality |
| Address pincode       | `address_pincode`            | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Add (advanced) |
| Native place          | `native_place`               | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Add (advanced) |
| Work type             | `work_type`                  | `work_type`        | select          | ✓ | ✗ | ✗ | Work        | eq, in              | hardcoded  | OK (small fixed enum) |
| Work hours            | `work_hours`                 | `work_hours`       | text            | ✓ | ✗ | ✗ | Work        | eq, in              | inline     | Should be `select` |
| Worker type           | `worker_type`                | `worker_type`      | select          | ✓ | ✗ | ✗ | Work        | eq                  | hardcoded  | OK |
| Services              | `services` (text[])          | `services`         | array-contains  | ✓ | ✗ | ✓ | Work        | contains, overlaps  | inline     | OK |
| Primary service       | `primary_service`            | `primary_service`  | select          | ✓ | ✗ | ✗ | Work        | eq                  | inline (no options) | ⚠ no options array |
| Experience            | `experience_years`           | `experience_years` | number          | ✓ | ✗ | ✗ | Work        | gte, lte, between   | inline     | OK |
| Salary expectation    | `salary_expectation`         | `salary_expectation`| number         | ✓ | ✗ | ✗ | Financial   | gte, lte, between   | inline     | Should become `range` |
| Salary min/max        | `salary_min`,`salary_max`    | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Unify with `range` operator |
| Current salary        | `current_salary`             | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Add (advanced) |
| Available now         | `available_now`              | ✗                  | —               | ✗ | — | — | —           | —                   | —          | **Missing** — operational quick filter |
| Available from        | `available_from`             | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Add as date |
| Already working       | `already_working`            | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Add (advanced) |
| Joining urgency       | `joining_urgency`            | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Add (select) |
| Pet friendly          | `pet_friendly`               | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Add boolean |
| Pet types handled     | `pet_types_handled` (text[]) | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Add array-contains |
| Lead source           | `lead_source`                | ✗                  | —               | ✗ | — | — | —           | —                   | —          | **Missing** — attribution filter; source `lead_sources` |
| Lead source detail    | `lead_source_detail`         | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Add (text) |
| Referred by           | `referred_by_name/phone`     | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Add (text) |
| Status                | `status`                     | `status`           | select          | ✓ | ✗ | ✓ | Status      | eq, in              | hardcoded  | OK |
| Blacklisted           | `is_blacklisted`             | `is_blacklisted`   | boolean         | ✓ | ✗ | ✗ | Status      | eq                  | inline     | OK |
| Blacklist reason      | `blacklist_reason`           | ✗                  | —               | ✗ | — | — | —           | —                   | —          | Add (admin-only) |
| Times shared/hired    | `times_shared`,`times_hired` | ✗                  | —               | ✗ | — | — | —           | —                   | —          | **Missing** — performance filtering |
| Created at            | `created_at`                 | `created_at`       | date            | ✓ | ✗ | ✗ | Operational | gte, lte, between   | inline     | OK |
| Couple skill          | (synthetic)                  | `couple_skill`     | text            | client-only | ✓ | — | — | — | — | OK |
| Couple live-in        | (synthetic)                  | `couple_live_in`   | boolean         | client-only | ✓ | — | — | — | — | OK |

### 1.2 Clients (`public.clients`)

| Form Field         | DB Column                  | Registry Key       | Type           | Filterable | Hidden | Quick | Category    | Operators         | Source     | Notes |
|--------------------|----------------------------|--------------------|----------------|:---------:|:------:|:-----:|-------------|-------------------|------------|-------|
| Client name        | `client_name`              | `client_name`      | text           | ✓ | ✗ | ✗ | Identity    | ilike             | inline     | OK |
| Client code        | `client_id` (text)         | ✗                  | —              | ✗ | — | — | —           | —                 | —          | Add for lookup |
| Phone              | `phone`                    | `phone`            | text           | ✓ | ✗ | ✗ | Identity    | ilike, eq         | inline     | OK |
| Email              | `email`                    | ✗                  | —              | ✗ | — | — | —           | —                 | —          | Add |
| Location (legacy)  | `location`                 | `location`         | text ⚠        | ✓ | ✗ | ✗ | Identity    | ilike             | inline     | ⚠ Deprecate in favor of `address_city`/`address_area` |
| Address city       | `address_city`             | ✗                  | —              | ✗ | — | — | —           | —                 | —          | **Missing** — canonical |
| Address area       | `address_area`             | ✗                  | —              | ✗ | — | — | —           | —                 | —          | **Missing** — canonical |
| Address pincode    | `address_pincode`          | ✗                  | —              | ✗ | — | — | —           | —                 | —          | Add (advanced) |
| BHK / persons      | `bhk`, `num_persons`       | ✗                  | —              | ✗ | — | — | —           | —                 | —          | Add (operational) |
| Live-in            | `live_in`                  | ✗                  | —              | ✗ | — | — | —           | —                 | —          | Add boolean |
| Work type          | `work_type`                | `work_type`        | select         | ✓ | ✗ | ✗ | Work        | eq, in            | hardcoded  | OK |
| Services needed    | `services_needed` (text[]) | `services_needed`  | array-contains | ✓ | ✗ | ✓ | Work        | contains, overlaps| inline     | OK |
| Primary service    | `primary_service`          | `primary_service`  | select         | ✓ | ✗ | ✗ | Work        | eq                | inline (no options) | ⚠ |
| Hours needed       | `hours_needed`             | ✗                  | —              | ✗ | — | — | —           | —                 | —          | Add select |
| Timing             | `timing`                   | ✗                  | —              | ✗ | — | — | —           | —                 | —          | Add select |
| Budget min/max     | `budget_min`,`budget_max`  | both                | number         | ✓ | ✗ | ✗ | Financial   | gte, lte          | inline     | ⚠ Should be `range` field |
| Pref age min/max   | `pref_age_min/max`         | ✗                  | —              | ✗ | — | — | —           | —                 | —          | Add (range) |
| Pref religion      | `pref_religion`            | ✗                  | —              | ✗ | — | — | —           | —                 | —          | **Missing** — match driver |
| Pref caste         | `pref_caste`               | ✗                  | —              | ✗ | — | — | —           | —                 | —          | Add |
| Pref locations     | `pref_locations` (text[])  | ✗                  | —              | ✗ | — | — | —           | —                 | —          | Add array-contains |
| Pref experience    | `pref_experience`          | ✗                  | —              | ✗ | — | — | —           | —                 | —          | Add select |
| Status             | `status`                   | `status`           | select         | ✓ | ✗ | ✓ | Status      | eq, in            | inline (no options) | ⚠ |
| Pipeline stage     | `pipeline_stage`           | `pipeline_stage`   | select         | ✓ | ✗ | ✓ | Status      | eq, in            | inline (no options) | ⚠ source from `pipeline_stages` |
| Lead type          | `lead_type`                | `lead_type`        | select         | ✓ | ✗ | ✗ | Status      | eq                | hardcoded  | OK |
| Enrolled           | `enrolled_status`          | `enrolled_status`  | select         | ✓ | ✗ | ✗ | Status      | eq                | hardcoded  | OK |
| Blacklisted        | `is_blacklisted`           | `is_blacklisted`   | boolean        | ✓ | ✗ | ✗ | Status      | eq                | inline     | OK |
| Lost / hold reason | `lost_reason`,`hold_reason`| ✗                  | —              | ✗ | — | — | —           | —                 | —          | Add — source `reason_catalog` |
| Lead source        | `lead_source`              | ✗                  | —              | ✗ | — | — | —           | —                 | —          | **Missing** — attribution |
| Ready to pay       | `ready_to_pay_status`      | ✗                  | —              | ✗ | — | — | —           | —                 | —          | Add (commercial filter) |
| Assigned to        | `assigned_to` (text ⚠)     | ✗                  | —              | ✗ | — | — | —           | —                 | —          | **Missing** — but column is text not uuid → blocks RBAC "My Leads" |
| Last activity      | `last_activity_at`         | ✗                  | —              | ✗ | — | — | —           | —                 | —          | Add (date) |
| Created at         | `created_at`               | `created_at`       | date           | ✓ | ✗ | ✗ | Operational | gte, lte, between | inline     | OK |
| Budget overlap     | (synthetic)                | `budget_overlap`   | number         | client-only | ✓ | — | — | — | — | OK |

### 1.3 Requirements (`public.client_requirements`) — **NO REGISTRY EXISTS**

| Form Field             | DB Column                       | Registry Key | Type  | Notes |
|------------------------|---------------------------------|--------------|-------|-------|
| Service                | `service_type`                  | ✗ | select          | Should source `service_categories` |
| Pipeline stage         | `pipeline_stage`                | ✗ | select          | Source `pipeline_stages` |
| Pipeline reason        | `pipeline_reason`               | ✗ | select          | Source `reason_catalog` |
| Status                 | `status`                        | ✗ | select          | open/matched/closed |
| Work type              | `work_type`                     | ✗ | select          | |
| Hours needed           | `hours_needed`                  | ✗ | select          | |
| Stay type              | `stay_type`                     | ✗ | select          | live-in/out |
| Urgency                | `urgency`                       | ✗ | select          | Quick filter |
| Hiring timeline        | `hiring_timeline`               | ✗ | select          | |
| Need by date           | `need_by_date`                  | ✗ | date            | Quick filter (overdue/this-week) |
| Lead heat              | `lead_heat`                     | ✗ | select          | hot/warm/cold |
| Needs worker type      | `needs_worker_type`             | ✗ | select          | single/couple/either |
| Budget min/max         | `budget_min`,`budget_max`       | ✗ | range           | |
| Location               | `location`                      | ✗ | text ⚠         | Legacy free-text |
| Hiring city/area       | `hiring_address_city/area`      | ✗ | select cascade  | Canonical |
| Family members         | `family_members`                | ✗ | number          | |
| House type             | `house_type`                    | ✗ | select          | |
| Has pets / pet types   | `has_pets`,`pet_types`          | ✗ | bool / array    | |
| Skills (JSONB)         | `skills`                        | ✗ | jsonb — not filterable cleanly | Match-only |
| Cook details (JSONB)   | `cook_details`                  | ✗ | jsonb           | Match-only |
| Assigned maid          | `assigned_maid_id`              | ✗ | uuid            | Hidden join |
| Client                 | `client_id`                     | ✗ | uuid            | Hidden join |
| Created / updated      | `created_at`,`updated_at`       | ✗ | date            | |

**Action: Build `requirementsRegistry.ts` in next phase. Highest priority.**

### 1.4 Contracts (`public.contracts`) — already strong

Only gaps:
- `renewal_of` (uuid) — surface as boolean "Renewed contract"
- `cancel_reason`, `cancelled_at` — add cancellation filters (source `reason_catalog`)
- `advance_amount` — number, advanced
- `payment_mode` `options` missing
- `template_type` `options` missing (currently free)
- `client_id`/`maid_id` correctly hidden ✓

### 1.5 Replacements (`public.replacement_requests`)

Gaps:
- `reason` — should source `reason_catalog` (category=`replacement`) instead of free select
- `priority` — needs hardcoded option list
- `status` — needs option list (open, in_progress, completed, cancelled)
- No `assigned_to` column → cannot filter by handler
- `state_bucket` synthetic ✓

---

## 2. Canonical Meaning Audit

| Concept            | Candidates                                                                 | Canonical                                          | Action |
|--------------------|----------------------------------------------------------------------------|---------------------------------------------------|--------|
| Maid location      | `work_area` (text), `address_city`+`address_area` (structured), `native_place` | **`address_city` + `address_area`** (structured) | Promote structured; mark `work_area` as legacy read-only; backfill |
| Client location    | `location` (text), `address_city`+`address_area`                            | **`address_city` + `address_area`**               | Same as above |
| Requirement loc    | `location` (text), `hiring_address_city`+`hiring_address_area`              | **`hiring_address_city` + `hiring_address_area`** | Same |
| Preferred location | `pref_locations` (text[] on clients)                                        | Keep — distinct semantic (match-only)             | Used by Match engine, NOT for filtering clients |
| Service            | `services` (array), `primary_service` (single)                              | Filtering: **`services` overlaps**; Reporting: **`primary_service`**; Matching: both | Document in registry comments |
| Status (client)    | `status`, `pipeline_stage`, `enrolled_status`, `is_blacklisted`             | **`pipeline_stage`** is the single lifecycle state | `status` becomes operational sub-state; document |
| Status (maid)      | `status`, `is_blacklisted`, `available_now`                                 | **`status`** primary; `available_now` is operational | OK |
| Contract state     | `status`, `trial_completed`, `fee_received`, `end_date`                     | **`status`** primary; others are facets           | OK |
| Assignment state   | `client_maid_assignments.status`, `profile_shares.status`, `contracts.status` | Hierarchy: share → assignment → contract        | Document the lifecycle |
| Reasons            | `lost_reason`, `hold_reason`, `blacklist_reason`, `cancel_reason`, `reason` | All should resolve via **`reason_catalog`** by category | Migrate in Foundation.3 |

---

## 3. Missing Operational Filters (Cross-Entity)

| Field             | Where to add                       | Priority | Source vocab          |
|-------------------|------------------------------------|----------|----------------------|
| Religion (select) | maids, clients (pref)              | HIGH     | `religions`          |
| Community         | maids                              | HIGH     | `communities`        |
| Language          | maids                              | HIGH     | New vocab table (`languages`) |
| Availability      | maids (`available_now`/`from`)     | HIGH     | inline               |
| Lead source       | maids, clients                     | HIGH     | `lead_sources`       |
| Assigned-to       | clients, requirements, replacements | HIGH    | `profiles` (uuid)    |
| Verification      | maids (no DB column yet)           | MED      | requires schema      |
| Document status   | maids (compute from `documents` jsonb) | MED  | synthetic            |
| Shift preference  | maids (`start_time`/`end_time`)    | LOW      | derived              |
| Food preference   | maids (`cook_details.diet_type`)   | MED      | jsonb path           |
| Pet preference    | maids `pet_friendly`               | MED      | inline               |
| Marital status    | maids, clients                     | MED      | static enum          |

---

## 4. Registry Completeness Audit

**Fields in DB but missing from registries:** see §1 — every row marked ✗.

**Fields in registries that are weak/legacy:**
- `maids.religion` typed as `text` — should be `select` sourcing `religions`.
- `clients.location`, `maids.work_area` — legacy free-text duplicates of structured address.
- All `select` fields with `inline (no options)` annotation — engine cannot render dropdown without options resolver.

**Duplicated registry concepts:** none within a single registry. Cross-entity: `services`/`services_needed`, `primary_service` — semantically the same join axis; future cross-entity query layer must alias.

**Legacy drift:** hardcoded `pipeline_stage` options in clients registry duplicate the seeded `pipeline_stages` table — already breaks if admin reorders.

---

## 5. Filter UX Tiering Recommendation

| Tier               | Maids                                                  | Clients                                            | Requirements                                | Contracts                          | Replacements             |
|--------------------|--------------------------------------------------------|----------------------------------------------------|---------------------------------------------|------------------------------------|--------------------------|
| **Quick (chips)**  | services, status, city, available_now                  | services_needed, pipeline_stage, city, lead_type   | service_type, urgency, pipeline_stage, need_by | status, expiry_bucket            | state_bucket, priority   |
| **Common**         | gender, religion, work_type, experience, salary, language | budget, primary_service, work_type, lead_source | budget, work_type, stay_type, lead_heat     | template_type, start/end date     | reason, requested date   |
| **Advanced**       | age, community, pet_friendly, address_pincode, native_place, blacklisted | pref_*, address_pincode, marital_status | family_members, house_type, pet info, skills | duration, fee_type, advance_amount | assigned_to, SLA bucket |
| **Internal/admin** | acquisition_cost, blacklist_reason, aadhaar, agency_name | blacklist_reason, score_note                      | pipeline_reason notes                       | cancel_reason, payment_screenshot | rejection notes          |
| **Hidden/system**  | partner_* (handled by couple synthetic), couple_skill  | budget_overlap, special_dates                     | assigned_maid_id (join)                     | client_id, maid_id (joins)         | client_id, maid_id ids   |

---

## 6. Source-of-Truth Map

| Operation         | Maids field                          | Clients field                        | Requirements field                 | Contracts field            |
|-------------------|--------------------------------------|--------------------------------------|------------------------------------|----------------------------|
| **Filtering**     | `services` (array), `address_city`, `status`, `is_blacklisted` | `pipeline_stage`, `address_city`, `services_needed`, `is_blacklisted` | `status`, `pipeline_stage`, `hiring_address_city`, `service_type` | `status`, `end_date` bucket |
| **Matching**      | `services` + `skills` + `address_area` + `salary_*` + `languages` | `pref_*` + `services_needed` + `budget_*` | `service_type` + `skills` + `budget` + `hiring_address_area` | n/a |
| **Reporting**     | `primary_service`, `status`, `lead_source`, `created_at` | `primary_service`, `pipeline_stage`, `lead_source`, `enrolled_status` | `service_type`, `status`, `urgency` | `status`, `fee_type`, `total_fee` |
| **Lifecycle state**| `status`                            | `pipeline_stage`                     | `pipeline_stage` (per requirement) | `status`                   |
| **Attribution**   | `lead_source` + `referred_by_*`      | `lead_source` + `assigned_to`        | inherits client                    | inherits client            |

**Rules going forward:**
1. `primary_service` is **report-canonical**; `services[]` is **filter+match canonical**.
2. `address_city`/`address_area` are **filter+report canonical**; `work_area`/`location` deprecated to display-only.
3. `pipeline_stage` is the **single lifecycle state**; `status` is operational sub-state where it exists.
4. All "reason" fields resolve via `reason_catalog` keyed by `category`.
5. `assigned_to` should migrate to `profiles.id` (uuid) before exposing RBAC filters.

---

## 7. Architectural Blockers Before Advanced Filter UX

| Blocker                                  | Impact on operator/AND-OR/AI phases                                  | Resolution phase |
|------------------------------------------|----------------------------------------------------------------------|------------------|
| No requirements registry                 | AI/automation can't query the operational backbone                   | Foundation.3     |
| Hardcoded `options:[]` drift             | Operator picker would show stale enums; AI parser would misclassify  | Foundation.4 (vocab resolver) |
| Free-text vs structured address          | Range/IN/IS-NOT operators on city would split data                   | Foundation.5     |
| `budget_min` + `budget_max` as twin filters | `between` operator inexpressible; AI query "budget around 20k" fails | Foundation.6 (range type) |
| `clients.assigned_to` is text not uuid   | Saved views "Mine" and team-shared filters cannot be safely scoped   | Foundation.7     |
| Reasons not registry-aware               | Cross-entity reason analytics impossible                             | Foundation.3     |
| Couple/partner fields outside registry   | Couple-aware filtering blocked                                       | Foundation.6     |

---

## 8. Recommended Next Phase Order

1. **Foundation.3 — Requirements registry** (new file + Explorer tab + filter wiring).
2. **Foundation.4 — Vocab option resolver**: shared hook turning `select` fields with `vocab: "religions" | "pipeline_stages" | "lead_sources" | "reasons:<category>"` into live options. Removes every `inline (no options)` and hardcoded enum.
3. **Foundation.5 — Structured location cascade**: city + area filters on maids/clients/requirements; legacy `location`/`work_area` marked `legacy: true` and demoted in picker.
4. **Foundation.6 — Range field type**: budget/salary/age pairs unified; engine emits `gte AND lte` server-side, `between` UI client-side.
5. **Foundation.7 — Assignment uuid migration**: `clients.assigned_to` → `assigned_to_id` (uuid → profiles), enable RBAC "Mine" saved view.
6. **Foundation.8 — Missing operational fields**: religion select / community / language / availability / lead_source / marital_status across registries.
7. **C.4 — Per-chip operator picker** (now safe: vocabularies stable, ranges unified, locations canonical).
8. **C.5 — FilterNode trees + AND/OR groups** (only after C.4 ships and saved-views handle nested shape).

---

## 9. Future Compatibility Snapshot

| Capability               | Ready now? | Blocked by                                                |
|--------------------------|:---------:|-----------------------------------------------------------|
| Nested condition groups  | ⚠         | Requires `FilterNode` tree refactor (post C.4)            |
| AND/OR logic             | ⚠         | Same as above                                             |
| Saved advanced queries   | Partial   | `useSavedViews` exists; needs nested-shape upgrade        |
| Shared team filters      | ✗         | Needs profile-scoped save + `assigned_to` uuid migration  |
| AI-assisted filtering    | ⚠         | Needs vocab resolver (Foundation.4) for entity grounding  |
| Elasticsearch / fulltext | ✗         | Requires column inventory + GIN indexes; not blocking now |
| Automation triggers      | ⚠         | Needs registry-complete requirements + reason catalog     |

---

End of audit.
