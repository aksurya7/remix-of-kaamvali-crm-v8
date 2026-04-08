

## Plan: Unify Client Forms (New + Edit) and Restructure Step 1

### Problem
1. **Edit Client Dialog** and **New Client Wizard** use completely different layouts and components
2. `ClientRequirements.tsx` (used in Edit) is an older version missing pets, baby age, urgency, timeline fields
3. Step 1 currently has too many fields (location, work type, budget, services, skills) — should only have Name + Phone
4. No pet module in Step 1 quick form or Edit dialog requirements

### Changes

#### 1. Simplify Step 1 — Only Name + Phone
**File: `src/components/client/steps/Step1FastEntry.tsx`**
- Keep only: Client Name, Phone (with duplicate detection)
- Remove from Step 1: Location, WorkType, Hours, Budget Min/Max, ServiceSelector, PrimaryService, ClientServiceSkills
- These all move into the requirement form (Step 2)

**File: `src/components/client/ClientRegistrationWizard.tsx`**
- Update `saveClient()` validation: only require name + phone (no location/services check)
- Update payload: only save `client_name`, `phone`, `pipeline_stage`
- Remove `selectedServices`, `primaryService` state from wizard level (requirements handle this now)

#### 2. Unify Requirements Component
**Replace `src/components/ClientRequirements.tsx`** with a wrapper that reuses `Step2Requirements.tsx`

- Rename/refactor `Step2Requirements` to be a shared component (e.g. `src/components/shared/ClientRequirementsManager.tsx`)
- It already has: service, location, budget, hours, stay type, house type, urgency, timeline, pets, baby age, notes
- Add `work_type` selector (Part Time → Full Time → Live In) into the requirement form if not already prominent
- Use this single component in both:
  - Wizard Step 2
  - Edit Client Dialog (replacing old `ClientRequirements`)

#### 3. Restructure Edit Client Dialog
**File: `src/components/EditClientDialog.tsx`**
- **Section 1**: Basic Info — Name, Phone, Email only (mirrors Step 1)
- **Section 2**: Requirements — embed the unified `ClientRequirementsManager` component (same as wizard Step 2, with pets, baby age, etc.)
- **Section 3**: Maid Preferences (keep as-is)
- **Section 4**: Lead Qualification (keep as-is)
- **Section 5**: Contract (keep as-is, shown when enrolled)
- Remove duplicate fields that are now in requirements (location, services, budget, work type, hours, bhk from top-level form)

#### 4. Service + Skills in Requirements
- Each requirement already captures `service_type` — add `ClientServiceSkills` display per requirement
- Add `PrimaryServiceSelector` logic: when client has multiple requirements with different services, one can be marked primary

### Files to Create/Edit
| File | Action |
|------|--------|
| `src/components/shared/ClientRequirementsManager.tsx` | Create — extracted from Step2Requirements, reusable |
| `src/components/client/steps/Step1FastEntry.tsx` | Simplify to Name + Phone only |
| `src/components/client/steps/Step2Requirements.tsx` | Import shared component |
| `src/components/client/ClientRegistrationWizard.tsx` | Remove service/location state, simplify save |
| `src/components/EditClientDialog.tsx` | Replace inline fields with shared requirements manager |
| `src/components/ClientRequirements.tsx` | Delete (replaced by shared component) |

### What stays the same
- Steps 3-5 of wizard unchanged
- Database schema unchanged (all fields already exist)
- Phone duplicate detection stays in Step 1
- All requirement fields (pets, baby age, urgency, timeline) preserved

