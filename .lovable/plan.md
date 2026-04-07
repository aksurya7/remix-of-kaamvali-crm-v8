

# Plan: Shared Modules, Pipeline Fixes, SmartCombobox Bug, Lead Source Revamp

## Issues Identified

1. **Client form missing Work Type field** — Client Add/Edit has "Hours Needed" as a flat list but no Work Type (Full Time/Part Time/Live In) with conditional hours like maid registration
2. **Pipeline "Lost" not showing lost reason input** — In Add New client form, when selecting "Lost" pipeline stage, no lost reason field appears (only exists in EditClientDialog)
3. **SmartCombobox false fuzzy warning** — When clicking an existing option from the dropdown (e.g. "Colaba"), `addItem()` runs fuzzy check which triggers the warning. Fuzzy check should only run for custom/typed values, not for existing list items
4. **Location dropdown not showing suggestions** — The dropdown only opens when typing; need to show full list on focus
5. **Lead Source/Referral system needs restructuring** — Current system is basic. Need structured categories: Meta Ads, Referral (with sub-types), Walking, Banner/Ads, Agency, Other

---

## 1. Fix SmartCombobox — No Fuzzy Warning for Existing Options

**File**: `src/components/SmartCombobox.tsx`

**Problem**: When clicking "Colaba" from the dropdown, `addItem("Colaba")` calls `findFuzzyMatch` which matches itself and shows the warning.

**Fix**: 
- When clicking an existing option from the filtered list, call `onToggle` directly instead of going through `addItem()` (which has the fuzzy check). Only run `addItem()` for the "+ Add" custom value button.
- Also ensure the dropdown shows all options on focus (not just when typing).

## 2. Shared Work Type + Hours Module

**Create**: `src/components/shared/WorkTypeHoursSelector.tsx`

A reusable component used by both maid SkillsStep and client forms:
- Work Type selector: Full Time / Part Time / Live In
- Hours selector: conditional based on work type (Part Time: 0.5-6, Full Time: 6-15, Live In: auto 24)
- Start/End time: only if not live-in

**Update**: 
- `src/components/registration/SkillsStep.tsx` — Replace inline work type/hours with shared component
- `src/pages/Clients.tsx` — Replace hours dropdown in Add New with shared component
- `src/components/EditClientDialog.tsx` — Replace hours dropdown with shared component

**DB**: Client table already has `hours_needed`. Need to add `work_type` column to clients table.

## 3. Pipeline Stage — Lost Reason & Hold Reason in Add New Form

**File**: `src/pages/Clients.tsx` (Add New tab, lines ~751-762)

Add conditional fields after the pipeline stage picker:
- If selected stage is "Lost" → show SmartSelect for lost_reason
- If selected stage is "On Hold" → show textarea for hold_reason
- Save these values in the payload

## 4. Lead Source Revamp

**File**: `src/components/registration/DocumentsStep.tsx`

Replace the current flat lead_source Select with a structured system:

```text
Lead Source Options:
├── Meta Ads
│   ├── WhatsApp Ad
│   ├── Instagram Ad
│   └── Facebook Ad
├── Referral
│   ├── Maid Referral → search/link maid by name/phone/ID
│   ├── Client Referral → search/link client by name/phone
│   └── Friends/Family
├── Walk-in
├── Banner / Poster / Pamphlet
├── Agency Refer → Agency name input
├── Phone Call
└── Other → free text input
```

**DB Migration**: Add columns to maids table:
- `referral_source_type` (text) — "maid" | "client" | "friends"
- `referral_entity_id` (uuid, nullable) — linked maid/client ID
- `agency_name` (text, nullable)
- `lead_source_detail` (text, nullable) — for "other" free text

## 5. Shared Service Selector Module

**Create**: `src/components/shared/ServiceSelector.tsx`

Reusable service badge picker used in:
- Maid registration (ServiceSelectionStep)
- Client Add New
- Client Edit Dialog
- Filters

Single component, same data source (`SERVICE_LABELS`, `SERVICE_ICONS`).

---

## Database Migration

```sql
ALTER TABLE public.clients 
  ADD COLUMN IF NOT EXISTS work_type text DEFAULT 'full_time';

ALTER TABLE public.maids
  ADD COLUMN IF NOT EXISTS referral_source_type text,
  ADD COLUMN IF NOT EXISTS referral_entity_id uuid,
  ADD COLUMN IF NOT EXISTS agency_name text,
  ADD COLUMN IF NOT EXISTS lead_source_detail text;
```

## Files to Create/Edit

| File | Changes |
|------|---------|
| `src/components/shared/WorkTypeHoursSelector.tsx` | **New** — shared work type + hours picker |
| `src/components/shared/ServiceSelector.tsx` | **New** — shared service badge picker |
| `src/components/SmartCombobox.tsx` | Fix: separate click-existing vs add-custom paths |
| `src/components/registration/SkillsStep.tsx` | Use shared WorkTypeHoursSelector |
| `src/pages/Clients.tsx` | Use shared components; add lost/hold reason in Add New |
| `src/components/EditClientDialog.tsx` | Use shared WorkTypeHoursSelector + ServiceSelector |
| `src/components/registration/DocumentsStep.tsx` | Revamp lead source with structured categories |
| `src/components/registration/ServiceSelectionStep.tsx` | Use shared ServiceSelector |
| Migration SQL | Add `work_type` to clients, referral fields to maids |

