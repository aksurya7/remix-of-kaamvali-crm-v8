# Admin Settings → Data & Fields — Audit & Cleanup Proposal

_Generated: 2026-05-28. Scope: 5 tabs under "Data & Fields" group only._

Legend — **Active** = wired & used · **Duplicate** = >1 source of truth · **Dead** = no consumer / unreachable via this tab · **Hardcoded** = UI ignores admin value · **Orphan** = DB table with no admin UI.

---

## 1. Tab inventory

### 1.1 Options (`OptionsManager` → `FIELD_DEFAULTS` + `field_suggestions` approved values)

| Key | Used via `SmartSelect`/`getOptions` at | Also in (other source) | Status |
|---|---|---|---|
| `location` | LocationStep, BasicInfoStep, Step2ServiceSalary, CoupleWizard, MaidList filter, Clients filter, MaidPreferencesForm | DB `cities` + `areas` (LocationCascade) | **Duplicate** |
| `native_place` | LocationStep, Step4MoreDetails | — | Active |
| `salary` | DocumentsStep only | DB `salary_presets` (Form Pack) — SalaryRangeSelector | **Duplicate** (legacy) |
| `payment_mode` | Step5Contract | — | Active |
| `religion` | MaidList filter | DB `religions` (Global Modules) — ReligionSelect uses DB | **Duplicate** |
| `lost_reason` | ClientRequirementsManager (line 1160) | DB `lost_reasons` (Reasons tab) | **Duplicate — loophole** |
| `cuisine` | CuisinePicker | DB `cuisines` (orphan, no admin tab) | **Duplicate** |
| `bhk` | none (only labels in profileCompletion/sectionFieldConfigs) | — | **Dead in Options** |
| `diet_type` | none — Step2ServiceSalary & SkillsStep use hardcoded radios | — | **Dead in Options** |
| `work_type` | LOCKED — hardcoded enum (`full_time`/`part_time`/`live_in`) | code + DB `work_types` (Global Modules) | **Dead/Hardcoded** |
| `lead_type` | LOCKED — hardcoded in clientsRegistry | code | **Dead/Hardcoded** |
| `age` | none — DOB→age input replaces it | — | **Dead** |
| `language` | none (0 matches) | — | **Dead** |

→ 7 of 13 keys are useful; **6 are dead or duplicate-locked**.

Loopholes:
- `hold_reason` (singular) is invoked via `SmartSelect fieldName="hold_reason"` in `ClientRequirementsManager:1160`, but **no `hold_reason` key exists in `FIELD_DEFAULTS`** → dropdown is empty unless `field_suggestions` has approved entries. The real list lives in DB `hold_reasons` (Reasons tab) and is never read.
- Same pattern for `lost_reason` — UI reads FIELD_DEFAULTS, Reasons tab writes to `lost_reasons` DB table → admin edits don't appear in the dropdown.

---

### 1.2 Suggestions (`SuggestionsManager` → `field_suggestions` table)

Captures any value typed into a `SmartSelect`/`SmartCombobox`. Admin approves → flows into `getOptions()` for that `fieldName`.

| State | Behavior |
|---|---|
| Approved | Appended to FIELD_DEFAULTS for that key in `useFieldOptions`. |
| Disabled | Filtered out of FIELD_DEFAULTS for that key. |
| Pending | Shown here for review. |

Issues:
- For fields that are **also DB-backed** (religion, cuisine, lost_reason, cities, areas), an approved suggestion creates a **silent parallel list** the rest of the system never sees. Two truth sources, no reconciliation.
- No `fieldName` allow-list — typos in any form create permanent unmanageable rows.

Status: **Active but leaky**.

---

### 1.3 Global Modules (`GlobalModulesManager`)

Tab name suggests "all global data". Actually has **only 6 sub-tabs**:

| Sub-tab | DB table | Consumers | Status |
|---|---|---|---|
| Services & Skills | `custom_skills` | ServiceSelectionStep, SkillsStep, SkillSelector | Active |
| Religions | `religions` | ReligionSelect, registries (vocab) | Active |
| Genders | `genders` | registries (vocab) | Active |
| Work Types | `work_types` | registries (vocab) — but forms still use hardcoded enum | Partially active |
| Edit Reasons | `edit_reasons` | EditReasonDialog (audit reasons) | Active |
| Contact Relationships | `contact_relationships` | maid_contacts UI | Active |

Orphan DB tables (no admin UI anywhere):

| Table | Consumed by | Why orphaned |
|---|---|---|
| `cities` | LocationCascade | Edited only via direct DB / seed |
| `areas` | LocationCascade | Same |
| `countries`, `states` | LocationCascade | Same |
| `cuisines` | CuisinePicker | No CRUD UI — admins use Options.cuisine instead |
| `dishes` | CuisinePicker | Same |
| `communities` | CommunitySelect | No CRUD UI |
| `marital_status` | registry vocab | No CRUD UI (hardcoded list in forms) |
| `service_categories` | registry vocab | No CRUD UI (driven from custom_skills) |

---

### 1.4 Form Pack (`SalaryPresetsManager` + `LeadSourcesManager`)

| Module | DB | Consumers | Status |
|---|---|---|---|
| Salary Presets | `salary_presets` | `useSalaryPresets` → SalaryRangeSelector (BasicInfoStep, EditMaidDialog) | Active |
| Lead Sources | `lead_sources` | `useLeadSources` → LeadSourceSelector (BasicInfoStep, Step4Commercial, EditMaidDialog) | Active |

Issues:
- `DocumentsStep` (registration step 5) still uses **legacy** `SmartSelect fieldName="salary"` instead of `SalaryRangeSelector` — Salary Presets edits don't appear there.
- Naming: "Form Pack" is opaque. Two unrelated modules (salary, lead source) bundled by historical accident.

---

### 1.5 Reasons (`ReasonsManager` × 2)

| Module | DB | Where it should appear | Where it actually appears |
|---|---|---|---|
| Lost Reasons | `lost_reasons` | ClientRequirementsManager dropdown when stage = Lost | **Nowhere** — UI reads FIELD_DEFAULTS.`lost_reason` |
| On Hold Reasons | `hold_reasons` | ClientRequirementsManager dropdown when stage = On Hold | **Nowhere** — UI reads (missing) FIELD_DEFAULTS.`hold_reason` |

Status: **Broken end-to-end** — admin can add reasons but they never reach the dropdown. This is the biggest loophole in the Data & Fields section.

`edit_reasons` is **not** here — it lives under Global Modules (correctly wired).

---

## 2. Duplicate / conflicting source-of-truth map

| Field | Sources | Recommended winner |
|---|---|---|
| Religion | Options + DB `religions` | DB (Global Modules) |
| Cuisine | Options + DB `cuisines` | DB — but needs a new admin tab |
| Location (work area) | Options.`location` + DB `cities`/`areas` | DB cities/areas — retire free-text |
| Salary list | Options.`salary` + DB `salary_presets` | DB (Form Pack) |
| Lost reason | Options.`lost_reason` + DB `lost_reasons` | DB (Reasons) |
| Hold reason | (missing FIELD_DEFAULTS key) + DB `hold_reasons` | DB (Reasons) |
| Work type | Options.`work_type` (locked) + DB `work_types` + hardcoded enum | Hardcoded enum (3 values are fixed product semantics) — remove DB + Options entries |
| Lead type | Options.`lead_type` (locked) + hardcoded enum | Hardcoded enum |
| Lead source | DB `lead_sources` only | DB (already single source) ✅ |

---

## 3. Dead fields — safe to remove from `FIELD_DEFAULTS`

- `age` — replaced by DOB input
- `language` — zero consumers
- `bhk` — only used as labels, not as dropdown source
- `diet_type` — forms use hardcoded radios
- `work_type` — locked & hardcoded
- `lead_type` — locked & hardcoded

---

## 4. Missing wiring / loopholes

1. **Reasons tab is disconnected from UI** — `ClientRequirementsManager` reads `lost_reason`/`hold_reason` from `FIELD_DEFAULTS`/`field_suggestions`, ignoring the DB tables Admin manages. Highest-impact bug.
2. **`hold_reason` has no FIELD_DEFAULTS entry** — dropdown is permanently empty for new tenants.
3. **DocumentsStep salary** still uses legacy `SmartSelect fieldName="salary"`; Form Pack edits not applied.
4. **`field_suggestions` has no fieldName allow-list** — typos create permanent uncurated rows.
5. **Orphan DB tables** (`cuisines`, `dishes`, `communities`, `cities`, `areas`, `marital_status`, `service_categories`, `countries`, `states`) have no admin CRUD — only editable via SQL.
6. **Tab grouping is misleading**: "Options" + "Global Modules" + "Form Pack" + "Reasons" all manage the same conceptual thing (dropdown sources). 4 tabs for 1 mental model.

---

## 5. Cleanup proposal (ranked)

### P0 — Fix broken wiring (functional bug)
- Repoint `ClientRequirementsManager` `lost_reason` & `hold_reason` selects from `SmartSelect` → DB-backed (`useReasons('lost')`, `useReasons('hold')`).
- Delete `lost_reason` key from `FIELD_DEFAULTS`.
- Migrate any existing `field_suggestions` rows for `lost_reason`/`hold_reason` into `lost_reasons`/`hold_reasons` DB tables, then drop the suggestion rows.

### P1 — Consolidate duplicates to a single source of truth
- Religion: drop `FIELD_DEFAULTS.religion`; refactor MaidList filter to use DB religions.
- Cuisine: drop `FIELD_DEFAULTS.cuisine`; add a Cuisines + Dishes sub-tab in Global Modules; CuisinePicker reads DB only.
- Salary: switch DocumentsStep to `SalaryRangeSelector`; drop `FIELD_DEFAULTS.salary`.
- Location: route all free-text `location` selects through LocationCascade (cities/areas DB); drop `FIELD_DEFAULTS.location` after migration of legacy `maids.work_area` / `clients.location` values.

### P2 — Remove dead fields
- Delete from `FIELD_DEFAULTS` and `LOCKED_FIELDS`: `age`, `language`, `bhk`, `diet_type`, `work_type`, `lead_type`.
- Delete `LOCKED_FIELDS` constant entirely if all locked entries are gone.

### P3 — Expose orphan modules
- Add Global Modules sub-tabs for: Cuisines, Dishes, Communities (per-religion), Marital Status, Cities, Areas (cascading), Service Categories.
- Add `fieldName` allow-list to `field_suggestions` writes (reject unknown keys at hook level).

### P4 — Restructure tabs
After P0–P3, "Options" panel will be reduced to ~3 keys (`native_place`, `payment_mode`, …). Proposed final shape:

```
Data & Fields
├── Global Modules        (all DB-driven dropdown sources — single tab)
│   ├── Geography (countries/states/cities/areas)
│   ├── People (religions, communities, genders, marital status, contact relationships)
│   ├── Services (services, skills, cuisines, dishes)
│   ├── Workflow vocab (work types, pipeline stages, lead sources, lost reasons, hold reasons, edit reasons)
│   └── Salary Presets
├── Free-text Options     (the 2-3 ad-hoc dropdowns: native_place, payment_mode)
└── Suggestions           (pending values inbox, scoped to allow-listed fields only)
```

"Form Pack" and "Reasons" tabs disappear (merged into Global Modules). Sidebar shrinks from 5 → 3 entries in this group.

---

## 6. Approval gate

Pick which P-tier(s) to execute and we'll do a separate build-mode pass per tier. P0 is recommended first — it's a real bug (admin Reasons edits do nothing today).
