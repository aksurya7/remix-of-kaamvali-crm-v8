# Data & Fields Audit Plan

Goal: for each tab under **Admin Settings → Data & Fields**, document what it manages, where the data is used across the CRM, which fields are connected, which are unused, and what duplicates/loopholes need fixing.

No code changes in this phase — the deliverable is an audit document + a cleanup proposal. After you approve, we execute the cleanup in a second pass.

---

## Tabs in scope (5)

1. **Options** — `OptionsManager` driving `FIELD_DEFAULTS` (`src/data/fieldDefaults.ts`)
2. **Suggestions** — `field_suggestions` table (pending values flagged from imports/forms)
3. **Global Modules** — `GlobalModulesManager` (DB tables: countries, states, cities, areas, religions, communities, genders, service_categories, marital_status, contact_relationships, cuisines, dishes, custom_skills, etc.)
4. **Form Pack** — `SalaryPresetsManager` + `LeadSourcesManager`
5. **Reasons** — `lost_reasons` + `hold_reasons` (note: `edit_reasons` table exists but is **not** wired into nav)

---

## Step 1 — Inventory each tab

For every tab, produce a table with:

| Field / Module | Storage | Managed in tab | Consumed by (files/pages) | Status |
|---|---|---|---|---|

Statuses: **Active**, **Duplicate** (covered by another tab), **Dead** (no consumer), **Hardcoded fallback** (UI ignores admin values).

## Step 2 — Already-suspected loopholes to verify

Quick scan suggests these collisions — audit will confirm:

- `lost_reason` lives in **both** `FIELD_DEFAULTS` (Options) and `lost_reasons` table (Reasons) → one source of truth needed.
- `religion`, `cuisine` in Options vs `religions` / `cuisines` DB tables in Global Modules → duplicate.
- `work_type`, `lead_type` in Options vs hardcoded enums in registries (`clientsRegistry`, `maidsRegistry`) + `work_types` vocab.
- `age`, `salary` static arrays in `FIELD_DEFAULTS` — likely superseded by DOB→age input and `salary_presets` (Form Pack).
- `native_place`, `bhk`, `payment_mode`, `diet_type` — only in `FIELD_DEFAULTS`, check if any consumer reads them or if forms use free text / other sources.
- `EditReasonsManager` (`edit_reasons` table) exists but is **not exposed** anywhere in the new sidebar → either wire it under Reasons or remove the component.
- `LOCKED_FIELDS` set in `fieldDefaults.ts` (`lead_type`, `work_type`) — verify UI actually respects the lock.

## Step 3 — Cross-reference consumers

For each field, grep across:
- `src/components/registration/**`, `src/components/client/steps/**` (registration wizards)
- `src/components/edit/**` (edit dialogs)
- `src/lib/filters/registries/**` (Filters/Explorer pickers)
- `src/hooks/useFieldOptions.tsx`, `useGlobalData`, `useLeadSources`, `useSalaryPresets`
- Profile pages (`MaidProfile`, `ClientProfile`)

Mark any field that has **0 consumers** as Dead.

## Step 4 — Deliverable

Produce a single audit doc at `docs/ADMIN_DATA_FIELDS_AUDIT.md` containing:

1. **Per-tab inventory tables** (Step 1 format).
2. **Duplicate map** — every field with >1 source of truth and the recommended winner.
3. **Dead fields list** — safe to delete from `FIELD_DEFAULTS` / DB.
4. **Missing wiring** — e.g. `EditReasonsManager` not in nav.
5. **Cleanup proposal** ranked by impact:
   - P0: remove duplicates (consolidate to DB-driven tables).
   - P1: delete dead `FIELD_DEFAULTS` entries + their LOCKED set updates.
   - P2: wire orphaned managers (edit_reasons) or remove them.
   - P3: rename tabs for clarity (e.g. merge "Options" remnants into "Global Modules" if everything migrates).

## Step 5 — Approval gate

After you read the audit doc, you pick which P0/P1/P2/P3 items to execute. Cleanup edits (deleting fields, merging tabs, wiring orphans) happen in a separate build-mode pass — nothing in this audit phase touches business logic or schema.

---

## Out of scope (this phase)

- Any DB migration or data deletion.
- Redesigning the manager UIs themselves.
- Touching tabs outside the "Data & Fields" group.

## Files that will be created

- `docs/ADMIN_DATA_FIELDS_AUDIT.md` (new — the only output of this phase)
