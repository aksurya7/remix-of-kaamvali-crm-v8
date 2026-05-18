
# Phase Foundation.1 — System Seed + Locked Core Modules

Goal: transform the CRM from "dynamic but empty" → "dynamic but operationally stable" without reverting to hardcoded frontend values.

---

## Part A — Schema changes (one migration)

Add three flags to every controlled-vocabulary table. All nullable-safe with defaults so existing rows are unaffected.

```text
is_system  boolean NOT NULL DEFAULT false   -- shipped by platform, cannot delete
is_locked  boolean NOT NULL DEFAULT false   -- name/key cannot be edited (sort_order + is_active still editable)
is_default boolean NOT NULL DEFAULT false   -- pre-selected in new forms / fallback value
```

Tables receiving these columns:

- `pipeline_stages`
- `service_categories`
- `work_types`
- `religions`
- `communities`
- `genders`
- `lead_sources`
- `salary_presets`
- `hold_reasons`
- `lost_reasons`
- `cuisines`
- `dishes`
- `custom_skills`

Plus add a new table for reason taxonomies that don't exist yet:

```text
reason_catalog (
  id, category text,        -- 'replacement' | 'stage_change' | 'contract_cancel' | 'blacklist'
  name text,
  is_system, is_locked, is_default, is_active, sort_order
)
```

Add a DB trigger on each table that blocks `DELETE` and `UPDATE name/key` when `is_system = true`, raising a friendly exception. Admins can still toggle `is_active` and change `sort_order`.

---

## Part B — Idempotent seed migration

Single migration using `INSERT ... ON CONFLICT (name) DO UPDATE SET is_system=true, is_locked=true, ...` so:
- existing user-added rows with the same name get upgraded to system-protected (acceptable — they represent the same concept)
- repeat runs are no-ops
- net-new rows are inserted with proper `sort_order`

### Seeded core values

**pipeline_stages** (category, name): active→Fresh, Follow Up, Interested, Negotiation; closed→Converted, Lost, On Hold

**service_categories**: house_maid, cook, babysitter, elder_care, patient_care, japa_maid, housekeeping, driver

**work_types**: full_time, part_time, live_in, live_out

**religions**: Hindu, Muslim, Christian, Sikh, Jain, Buddhist, Other

**communities**: minimal per-religion baseline (Brahmin/Maratha for Hindu, Sunni/Shia for Muslim, Catholic/Protestant for Christian, etc.)

**genders**: Female, Male, Other

**lead_sources**: WhatsApp Ad, Facebook Ad, Instagram, Google, Reference, Walk-in, Phone Call, Existing Maid, JustDial, Sulekha, Other

**salary_presets**: per work_type — 6k/8k/10k/12k/15k/18k/20k/25k/30k

**hold_reasons**: Budget Mismatch, Timing Issue, Need More Profiles, Family Decision Pending, Other

**lost_reasons**: Hired Elsewhere, Budget Too Low, Not Responding, Location Mismatch, Service Not Available, Other

**reason_catalog**:
- replacement: Performance Issue, Behavior Issue, Health Issue, Left Without Notice, Salary Dispute, Client Request, Trial Failed
- stage_change: Client Request, Pricing Mismatch, Maid Unavailable, Better Match Found
- contract_cancel: Mutual Agreement, Non-payment, Service Issue, Maid Left
- blacklist: Fraud, Theft, Abusive Behavior, No-show, Fake Information

**cuisines** (cook service): North Indian, South Indian, Maharashtrian, Gujarati, Bengali, Punjabi, Chinese, Continental

**dishes**: 3-5 anchors per cuisine (Roti/Dal/Sabzi for North Indian, etc.)

---

## Part C — Frontend changes

### Admin managers (Global Modules section)

Update each manager component to show system status:

- `LeadSourcesManager.tsx`
- `PipelineStagesManager.tsx`
- `OptionsManager.tsx` (religions/genders/work types/cuisines/etc)
- `ReasonsManager.tsx` (hold/lost/new reason_catalog)
- `SalaryPresetsManager.tsx`
- `GlobalModulesManager.tsx`

UI additions per row:
- Lock icon (🔒) next to name when `is_system = true`
- "Core" badge (use existing `Badge` with `variant="secondary"`)
- Star icon for `is_default = true`
- Delete button → disabled with tooltip "Core system value — cannot be deleted" when `is_system`
- Name input → read-only when `is_locked`
- Reorder + active toggle remain enabled always
- New "Set as default" action (one default per scope)

### Hooks

Extend `useGlobalData.ts` and admin hooks to:
- include `is_system`, `is_locked`, `is_default` in returned rows
- expose `defaultName` helper for each vocabulary (used by forms for auto-select)
- block delete client-side when `is_system` (DB also blocks as defense-in-depth)

### Forms

Forms that pick from these vocabularies auto-select the `is_default = true` row on first mount when value is empty. No hardcoded fallbacks anywhere — pure DB-driven.

### Filters

`registries/*Registry.ts` continue to source options from the same hooks. No change to filter architecture — they automatically benefit from stable seed data. Empty-state messaging in `ValueEditor` updated: when an `optionsSource` returns 0 rows, show "No values configured — set up in Admin → Global Modules" instead of an empty dropdown.

---

## Part D — Empty-state audit report (delivered after migration)

Will produce `docs/PHASE_FOUNDATION_1_AUDIT.md` mapping:
- module → dependent vocabulary table → seeded? (yes/no) → filter usage → forms using it
- explicit list of every place a null-vocabulary previously caused: empty dropdown, broken filter chip, broken pipeline view, missing badge color, broken segment

---

## Execution order

1. Migration #1: add 3 columns to all 13 existing tables + create `reason_catalog` + protection triggers.
2. Migration #2: idempotent seed of all core values with `is_system=true, is_locked=true` and appropriate `is_default` flags.
3. Frontend: hook updates → admin manager UI (lock/badge/default) → form auto-default behavior → filter empty-state copy.
4. Audit doc + engineering report.

Migrations 1 and 2 are submitted separately so types regenerate cleanly between them.

---

## Risks

- **Name collision upgrades**: if a user has a row named "Fresh" already, it gets promoted to system-locked. Acceptable and reversible (admin can rename their custom one beforehand — not expected since these tables are mostly empty per your report).
- **Triggers blocking legitimate edits**: edit-name on system rows will throw. Mitigated by hiding the input/disable in UI and clear error toast.
- **Default uniqueness**: enforced via partial unique index `WHERE is_default = true` per scope (per category for pipeline, per work_type for salary, etc.).

## Out of scope (future phases)

- FilterNode tree / AND-OR groups
- Per-chip operator picker
- Saved views sharing
- Vocabulary versioning / audit history per row

Approve to proceed with Migration #1.
