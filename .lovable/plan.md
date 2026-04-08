
## Plan: Client Profile Enhancements + Share Pipeline Trial Tracking

### 1. Services Needed on Client Profile Page
- Show service badges (read-only) using the same `ServiceSelector` component as maid registration
- Add an "Edit" toggle button that switches to inline editable mode
- When editing, save changes directly to the `clients.services_needed` field

### 2. Requirements Section — Accordion Style
- Replace the current "click Edit to see requirements" with expandable/collapsible accordion cards
- Each requirement shows a compact summary header (service icon, location, budget, status)
- Click to expand and see full details (work type, hours, pets, baby age, notes, etc.)
- Add "Edit" and "Delete" action buttons inside each expanded card
- "Add Requirement" button at the top

### 3. Share Pipeline — Full Trial & Hire Tracking

**New fields on `profile_shares` table (migration):**
- `trial_scheduled` (boolean, default false)
- `trial_days` (integer)
- `trial_start_date` (date)
- `trial_end_date` (date)
- `trial_status` (text: scheduled / ongoing / completed / failed)
- `trial_notes` (text)
- `hired_as` (text: 'new_contract' or 'replacement')
- `rejection_reason` (text)
- `status_reason` (text — reason for EVERY status transition)
- `status_history` (jsonb — log of all transitions with timestamp + reason)

**Updated pipeline statuses:** Shared → Shortlisted → Trial → Hired / Rejected

**Status change flow:**
- Every status change opens a reason dialog (mandatory text input)
- When changing to "Trial": show trial fields (days, start date, notes)
- When changing to "Hired": ask "Is this a Replacement or New Contract?"
  - **Replacement** → auto-create entry in `client_replacements`, increment `replacements_used`
  - **New Contract** → redirect to Edit Client > Enrolled section to fill contract details
- When changing to "Rejected": ask for rejection reason (stored separately for easy filtering)
- All transitions logged in `status_history` jsonb array

### 4. UI Updates in SharePipelineView
- Show trial info (days, dates, status) when trial is active
- Show rejection reason badge when rejected
- Show "Replacement" or "New Contract" tag when hired
- Compact card layout with status timeline

### Files to Edit/Create
| File | Action |
|------|--------|
| `src/pages/ClientProfile.tsx` | Add services badges section + accordion requirements |
| `src/components/shared/SharePipelineView.tsx` | Add trial fields, status change reason dialog, hire flow |
| `src/components/shared/ClientRequirementsManager.tsx` | Add accordion mode for view-only display |
| DB migration | Add trial + hire fields to `profile_shares` |

### What stays the same
- Database schema for requirements, assignments, replacements unchanged
- ServiceSelector component unchanged
- Edit Client dialog unchanged
