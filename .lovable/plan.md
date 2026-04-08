

## Plan: Fix Pet Module, Unify Service Selector, Add Assignment Tracking & Share Pipeline

### Summary
Fix pet count per type, replace requirement service dropdown with the shared ServiceSelector cards, remove urgency, lock contract to enrolled-only, and add two new features: maid-client assignment linking and profile share tracking pipeline.

---

### 1. Pet Module — Per-Pet-Type Count Inputs

**Current**: Single `pet_count` number for all pets combined.
**New**: When user selects "Dog" and "Cat", show two separate number inputs — "How many Dogs?" and "How many Cats?" — one per selected type.

**File**: `src/components/shared/ClientRequirementsManager.tsx`
- Change `pet_count: number` to `pet_counts: Record<string, number>` (e.g. `{ "Dog": 2, "Cat": 1 }`)
- Store as JSON in existing `pet_types` (text[]) + new approach: store counts in a JSONB field

**Database migration**: Add `pet_counts jsonb default '{}'` to `client_requirements`. Keep `pet_types` and `pet_count` for backward compat.

---

### 2. Replace Service Dropdown with Shared ServiceSelector

**Current**: Requirements form uses a `<Select>` dropdown for service type.
**New**: Use the same `ServiceSelector` component (badge variant) used in maid registration. This becomes THE single service selector across the entire app.

**File**: `src/components/shared/ClientRequirementsManager.tsx`
- Replace service `<Select>` with `<ServiceSelector variant="badges" />` (single-select mode — add `singleSelect` prop to ServiceSelector)
- Same component used in: maid registration, client requirements, filters, Genie

**File**: `src/components/shared/ServiceSelector.tsx`
- Add optional `singleSelect?: boolean` prop — when true, clicking replaces selection instead of toggling

---

### 3. Remove Urgency Field

**File**: `src/components/shared/ClientRequirementsManager.tsx`
- Remove urgency `<Select>`, remove from `EMPTY_FORM`, remove from save payload, remove from requirement card display
- Keep column in DB (no migration needed), just stop showing/saving it

---

### 4. Contract Tab — Only When Enrolled

**Current**: Already conditional on `enrolled_status === "enrolled"` in EditClientDialog — confirmed working.
**Wizard Step 5**: Check if Step5Contract also respects this. If not, gate it.

**File**: `src/components/client/steps/Step5Contract.tsx` — wrap content with enrolled check

---

### 5. New Feature: Maid-Client Assignment Tracking

When a client is enrolled, allow linking one or more maids to the client.

**New table**: `client_maid_assignments`
```sql
CREATE TABLE client_maid_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL,
  maid_id uuid NOT NULL,
  service_type text,
  agreed_salary integer DEFAULT 0,
  start_date date DEFAULT CURRENT_DATE,
  end_date date,
  status text DEFAULT 'active', -- active, ended, replaced
  notes text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE client_maid_assignments ENABLE ROW LEVEL SECURITY;
-- RLS: anon + authenticated full access (internal CRM)
```

**UI — Client Side** (`EditClientDialog.tsx` enrolled section):
- New card: "👥 Assigned Maids" showing linked maids with basic details (name, maid_id, service, salary, location)
- Add/remove assignment button
- Searchable maid picker (search by name/phone/maid_id)

**UI — Maid Side** (`MaidProfile.tsx`):
- New card: "👤 Working With" showing linked client(s) with basic details (name, phone, location)

---

### 6. New Feature: Profile Share Pipeline (Share → Shortlisted → Hired → Rejected)

**New table**: `profile_shares`
```sql
CREATE TABLE profile_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  maid_id uuid NOT NULL,
  client_id uuid NOT NULL,
  shared_by text DEFAULT 'Admin',
  status text DEFAULT 'shared', -- shared, shortlisted, hired, rejected
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE profile_shares ENABLE ROW LEVEL SECURITY;
```

**Share Flow** (`MaidProfile.tsx` — copyShareLink):
- Instead of direct clipboard copy, show a dialog: "Select Client" with searchable client list
- After selecting client → copy link to clipboard + insert `profile_shares` record
- Log activity with client + maid IDs

**Client Profile** (`EditClientDialog.tsx`):
- New section: "📋 Shared Profiles" — list of maids shared with this client
- Each entry shows: maid name, maid_id, date shared, status badge
- Dropdown to change status: Shared → Shortlisted → Hired → Rejected

**Maid Profile** (`MaidProfile.tsx`):
- New section: "📤 Shared With Clients" — list of clients this maid was shared with
- Shows: client name, date, status

---

### Files to Create/Edit

| File | Action |
|------|--------|
| `src/components/shared/ClientRequirementsManager.tsx` | Fix pet per-type counts, replace service dropdown with ServiceSelector badges, remove urgency |
| `src/components/shared/ServiceSelector.tsx` | Add `singleSelect` prop |
| `src/components/EditClientDialog.tsx` | Add Assignment section + Share Pipeline section |
| `src/pages/MaidProfile.tsx` | Add "Working With" card + "Shared With" card + share-with-client dialog |
| `src/components/shared/ShareWithClientDialog.tsx` | Create — client picker + share action |
| `src/components/shared/AssignmentManager.tsx` | Create — manage maid-client assignments |
| `src/components/shared/SharePipelineView.tsx` | Create — display shared profiles with status |
| DB migration | Add `pet_counts`, `client_maid_assignments`, `profile_shares` tables |

