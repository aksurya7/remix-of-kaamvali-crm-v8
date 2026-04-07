

# Plan: Advanced Filters, Customizable Services, Timing Selector, Maid Preferences in Add Form, Ready-to-Pay Select

## Changes Overview

### 1. Redesign Maid Filter — Clean, Compact, Advanced Conditions

**Current**: Cluttered collapsible with all filters dumped in a grid.

**New Design** in `MaidList.tsx`:
- **Top bar**: Search + quick service badge row (keep as-is, already clean)
- **Advanced filter panel**: Replace the messy collapsible with a "condition builder" approach:
  - Button: "+ Add Filter" opens a dropdown of filter categories (Location, Work Type, Salary Range, Experience, Status, Gender, Hours, Religion, Age)
  - Each selected filter appears as a compact inline chip-row with its own selector
  - Only active filters are visible — no empty dropdowns cluttering the screen
  - Each filter chip has an X to remove
- Keep the active filter badges at the bottom (already exists)
- This is cleaner: user adds conditions one by one to narrow down

### 2. Redesign Client Filter — Add Condition-Based Advanced Filtering

**Current**: Only search + service badges + location + status (too basic).

**New Design** in `Clients.tsx` (list tab):
- Same condition-builder pattern as maid filter
- Available filter conditions: Service, Location, Status, Pipeline Stage, Lead Type, Budget Range, Work Type, Hours
- "+ Add Filter" button with category picker
- Each active condition renders inline with its selector + X to remove

### 3. Customizable Service Categories (Admin-Managed)

**Current**: Services are hardcoded in `types/maid.ts` (`SERVICE_LABELS`, `SERVICE_ICONS`). Cannot add "Corporate", "Packing", etc.

**Solution**:
- Create a `service_categories` table in DB: `id`, `key` (slug), `label`, `icon` (emoji), `sort_order`, `is_active`
- Seed it with current 7 services
- Create a hook `useServiceCategories()` that fetches from DB, falls back to static
- Update `ServiceSelector.tsx` to use dynamic list from this hook
- Add "Service Categories" management in Admin Settings (OptionsManager pattern)
- Update `SERVICE_LABELS` usage across the app to use the dynamic source
- The `ServiceType` type becomes `string` in dynamic contexts

**DB Migration**:
```sql
CREATE TABLE public.service_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  label text NOT NULL,
  icon text NOT NULL DEFAULT '🔧',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Seed with existing services
INSERT INTO public.service_categories (key, label, icon, sort_order) VALUES
('house_maid','House Maid','🏠',0), ('cook','Cook / Maharaj','👨‍🍳',1),
('babysitter','Babysitter / Nanny','👶',2), ('elder_care','Elder Care','👴',3),
('patient_care','Patient Care','🏥',4), ('japa_maid','Japa Maid','🤱',5),
('housekeeping','Housekeeping','🧹',6);
ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;
-- RLS policies for anon/auth read, auth manage
```

### 4. Timing Field — Selectable From/To with AM/PM

**Current**: Plain text input `"e.g. 9 AM to 6 PM"`.

**New**: Create a `TimingSelector` component:
- Two selectors: "From" and "To", each using the existing `TIME_SLOTS` array
- Show only when work_type is NOT live_in (hide for 24hrs)
- Place below WorkTypeHoursSelector
- Use in both Add New client form and EditClientDialog
- Store as `"9:00 AM - 6:00 PM"` format in DB

### 5. Maid Preferences in Add New Client Form

**Current**: Maid Preferences only exist in EditClientDialog.

**Fix**: Extract maid preferences into a shared component `MaidPreferencesForm.tsx`:
- Age min/max, religion, caste, preferred locations (multi-select), experience preference, experience years, + **notes textarea** for extra info
- Use in both `Clients.tsx` (Add New tab) and `EditClientDialog.tsx`
- Add `pref_notes` column to clients table

### 6. "Ready to Pay Agency Fees?" — Change from Toggle to Select (Mandatory)

**Current**: Switch/toggle, optional.

**New**: Replace with a Select dropdown: "Yes" / "No" / "Maybe Later"
- Make it mandatory (validation before save)
- Update in both Add New and EditClientDialog
- Change DB column type handling (currently boolean `ready_to_pay`). Add new column `ready_to_pay_status` (text) or repurpose existing. Best to add `ready_to_pay_status text DEFAULT 'not_asked'` and keep boolean for backward compat.

---

## Database Migration

```sql
-- Service categories table
CREATE TABLE public.service_categories (...);

-- Pref notes for client
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS pref_notes text;

-- Ready to pay as selectable status
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS ready_to_pay_status text DEFAULT 'not_asked';
```

## Files to Create/Edit

| File | Changes |
|------|---------|
| `src/components/shared/FilterConditionBuilder.tsx` | **New** — reusable "+ Add Filter" condition builder |
| `src/components/shared/TimingSelector.tsx` | **New** — From/To AM/PM time picker |
| `src/components/shared/MaidPreferencesForm.tsx` | **New** — extracted maid preference fields |
| `src/components/shared/ServiceSelector.tsx` | Load services from DB hook instead of hardcoded |
| `src/hooks/useServiceCategories.ts` | **New** — fetch service_categories from DB |
| `src/pages/MaidList.tsx` | Replace filter UI with condition builder |
| `src/pages/Clients.tsx` | Replace filter UI with condition builder; add MaidPreferences + TimingSelector to Add New; change ready_to_pay to Select |
| `src/components/EditClientDialog.tsx` | Use shared MaidPreferencesForm; use TimingSelector; change ready_to_pay to Select |
| `src/components/admin/OptionsManager.tsx` | Add service categories management tab |
| `src/types/maid.ts` | Keep static types as fallback, add dynamic service helpers |
| Migration SQL | service_categories table + seed, pref_notes + ready_to_pay_status columns |

