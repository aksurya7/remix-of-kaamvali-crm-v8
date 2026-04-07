

# Plan: Smart Duplicate Detection, PDF Templates, Client Pipeline, Edit Bug Fix

## Issues to Address

1. **Location duplicate detection** — "Mira Road" and "Miraroad" both get accepted. Need fuzzy/normalized matching when adding new options.
2. **Conditional fields** — `lead_type`, `work_type` should not be editable via Options Manager (they are system-defined).
3. **PDF Template improvements** — Rename sections, expand variable list to cover ALL form fields, add 4-5 ready-made HTML templates.
4. **Client form — remove enrollment status from "Add New"** — New clients should start with pipeline_stage only (admin can add/edit pipeline stages and lost reasons in settings).
5. **Edit Client bug** — services_needed badges rendered twice. Fix deduplication.

---

## 1. Fuzzy Duplicate Detection in SmartSelect & OptionsManager

**Problem**: "Mira Road" vs "Miraroad" — normalization produces "Mira Road" and "Miraroad" which pass the `toLowerCase()` equality check.

**Fix** in `normalizeValue()` (fieldDefaults.ts) and both `SmartSelect.tsx` / `OptionsManager.tsx`:
- Add a `slugify` helper: strip spaces, hyphens, lowercase → `"miraroad"` matches `"miraroad"`
- Before inserting a new suggestion, check all existing options (static + approved) using slugified comparison
- If a near-match is found, show: "Similar option already exists: **Mira Road**. Use this instead?" with a button to select the existing one
- Apply same check in admin OptionsManager `handleAddNew`

**Also**: Add state/city awareness — add a `region` field default list with Indian states/cities to help auto-correct common location misspellings.

## 2. Conditional/System Fields — Lock from Options Manager

**Problem**: `lead_type` (Unknown/Legit/Not Legit) and `work_type` (Full Time/Part Time/Live In) are system-controlled values that should not be editable by admin.

**Fix** in `fieldDefaults.ts`:
- Add a `LOCKED_FIELDS` set: `["lead_type", "work_type"]`
- In `OptionsManager.tsx`: If `selectedField` is in `LOCKED_FIELDS`, hide "Add New", hide the X buttons on defaults, show a note "This field is system-managed"
- Admin can still hide/re-enable values but cannot add arbitrary new ones

## 3. PDF Template — Expanded Variables + Ready-Made Templates

**Changes to `ProfileTemplateSettings.tsx`:**

### 3a. Rename sections
- "PDF Profile Template" → "Maid Profile Template"
- Keep "Custom HTML PDF Template" as last option

### 3b. Expand TEMPLATE_VARIABLES to all maid fields
Add: `{{aadhaar}}`, `{{email}}`, `{{alt_phone}}`, `{{native_place}}`, `{{current_address}}`, `{{cook_diet_type}}`, `{{cook_cuisines}}`, `{{cook_best_dishes}}`, `{{lead_source}}`, `{{referred_by}}`, `{{caller_notes}}`, `{{start_time}}`, `{{end_time}}`, `{{status}}`, `{{created_at}}`, `{{documents}}`

### 3c. Add 4-5 ready-made HTML templates
Create a `PREMADE_TEMPLATES` array with:
1. **Clean Minimal** — White background, simple layout, photo left, details right
2. **Professional Card** — Bordered card with header bar in primary color, organized grid
3. **Modern Resume** — Two-column layout, sidebar for photo/contact, main area for skills
4. **Compact List** — Dense single-column, good for printing multiple profiles
5. **Custom** — Empty textarea for admin to write their own HTML

Each template is a complete HTML string with all variables. Admin clicks one to load it into the editor, can preview and modify.

### 3d. Auto-update mechanism
When new fields are added to the maid form in the future, the `TEMPLATE_VARIABLES` array in the component is the single source of truth — add a comment noting this.

## 4. Client Form — Remove Enrollment, Add Pipeline Stage

**Changes to `Clients.tsx` (Add New tab):**
- Remove the "Enrollment Status" dropdown from the new client form
- Add "Pipeline Stage" dropdown (using `pipelineStages` already fetched) — defaults to first stage
- Keep enrollment as edit-only (in `EditClientDialog`)

**Admin pipeline management**: Already exists in admin settings. Add `lost_reason` to the OptionsManager field list (already there in `FIELD_DEFAULTS`). Add `pipeline_stage` as a new field in OptionsManager so admin can add custom stages there too — OR keep the existing `pipeline_stages` table management. Since pipeline_stages already has its own table and management, keep it as-is but ensure lost_reasons are manageable via Options tab.

## 5. Edit Client — Fix Duplicate Services Bug

**Problem in `EditClientDialog.tsx`**: The services badges are rendered once in the grid (line ~192-210) and the `ClientServiceSkills` component also renders service badges internally.

**Fix**: Check `ClientServiceSkills.tsx` — if it re-renders the service selector badges, remove the duplicate. Or ensure the badges in `EditClientDialog` lines 192-210 are the only service selector, and `ClientServiceSkills` only shows the skill checkboxes beneath.

---

## Files to Edit

| File | Changes |
|------|---------|
| `src/data/fieldDefaults.ts` | Add `slugify()`, add `LOCKED_FIELDS` set |
| `src/components/SmartSelect.tsx` | Fuzzy duplicate check before inserting suggestion |
| `src/components/SmartCombobox.tsx` | Same fuzzy check |
| `src/components/admin/OptionsManager.tsx` | Fuzzy check on add, lock system fields UI |
| `src/components/admin/ProfileTemplateSettings.tsx` | Rename sections, expand variables, add premade templates |
| `src/pages/Clients.tsx` | Remove enrollment from Add New, add pipeline_stage picker |
| `src/components/EditClientDialog.tsx` | Remove duplicate services rendering |
| `src/components/ClientServiceSkills.tsx` | Verify no duplicate service badges |

