

# Plan: Email, Duplicate Detection, Multi-Requirements, Revenue Tracking

## Overview

This is a large feature set touching database schema, registration flows, client profiles, and admin views. Here is the implementation plan.

---

## Database Migration

New tables and columns needed:

```text
1. maids table:       + email (text, nullable)
                      + aadhaar_number (text, unique, nullable)

2. clients table:     + email (text, nullable)

3. NEW TABLE: client_requirements
   - id (uuid PK)
   - client_id (uuid FK → clients.id ON DELETE CASCADE)
   - service_type (text)
   - location (text)
   - budget_min (int, default 0)
   - budget_max (int, default 0)
   - hours_needed (text, default '8')
   - work_type (text, default 'full_time')
   - status (text, default 'open')  -- open/in_progress/won/lost
   - assigned_maid_id (uuid, nullable)
   - notes (text, nullable)
   - created_at, updated_at

4. NEW TABLE: revenue_entries
   - id (uuid PK)
   - entity_type (text)  -- 'client' or 'maid'
   - entity_id (uuid)
   - requirement_id (uuid, nullable FK → client_requirements.id)
   - amount (integer)
   - payment_date (date)
   - payment_type (text)  -- 'contract_fee', 'placement_fee', 'referral', 'other'
   - notes (text, nullable)
   - created_by (text, default 'Admin')
   - created_at
```

RLS: Both new tables get anon+authenticated full access (matching existing pattern). Enable realtime on `client_requirements` is optional.

---

## 1. Email Field (Simple)

- **BasicInfoStep.tsx**: Add optional email input below alt_phone
- **Register.tsx**: Include `email` in insert payload
- **EditMaid.tsx**: Include email field
- **Clients.tsx** (Add New form): Add email input
- **EditClientDialog.tsx**: Add email input
- Validation: simple regex check, show error inline, never block submission

---

## 2. Duplicate Detection

### Maid Registration
- **BasicInfoStep.tsx**: Add Aadhaar Number field (optional but checked for uniqueness)
- **Register.tsx** `handleSubmit`: Before insert, query `maids` table for matching `phone` OR `aadhaar_number`. If found:
  - Show a dialog: "Maid already exists: {name}" with buttons "View Profile" (navigates to `/maid/:id`) and "Cancel"
  - Block the insert

### Client Registration
- **Clients.tsx** `saveClient`: Before insert, query `clients` for matching `phone` OR `email`. If found:
  - Show dialog: "Client already exists: {name}" with "View Profile" and "Continue Anyway" buttons

### Database
- Add unique constraint on `maids.aadhaar_number` (WHERE NOT NULL)
- Phone uniqueness enforced at app level (not DB constraint, since deleted records may share phones)

---

## 3. Multi-Requirement System

### New Table: `client_requirements`
Each client can have multiple requirements (different services, locations, budgets).

### UI Changes in Clients page
- **Client card** (list view): Show a count badge "3 requirements" 
- **New tab or section**: When clicking a client, show a "Requirements" sub-panel with:
  - List of all requirements for that client
  - "Add Requirement" button opening an inline form (service, location, budget, hours, status)
  - Each requirement row shows status badge, assigned maid, location
  - Click to expand/edit

### Client Profile Detail
- Create a new expandable section or dialog showing all requirements
- Each requirement has its own status (open/in_progress/won/lost) and can be independently matched

---

## 4. Revenue Tracking (Admin Only)

### New Table: `revenue_entries`
Tracks money earned per client or per maid, optionally linked to a requirement.

### UI
- **Client card**: Add a "Revenue" section (admin-only visibility, controlled by a simple localStorage flag or role check for now)
- **MaidProfile.tsx**: Add "Revenue" card showing total earnings generated
- **AdminSettings or Dashboard**: Summary stats — total revenue, per-client, per-maid breakdown

### Admin-Only Visibility
- Since role-based access is not fully implemented yet, use a simple approach: check `localStorage.getItem("user_role") === "admin"` to conditionally render revenue sections
- Add a note that this should be replaced with proper RBAC later

---

## 5. Client Profile Improvement

- Add tabs to the client detail view: **Requirements | Revenue | Activity**
- Requirements tab: list from `client_requirements` table
- Revenue tab: list from `revenue_entries` filtered by client
- Activity tab: list from `activity_logs` filtered by entity

---

## Files to Create/Edit

| File | Changes |
|------|---------|
| Migration SQL | Add email/aadhaar columns, create 2 new tables |
| `src/components/registration/BasicInfoStep.tsx` | Add email + aadhaar fields |
| `src/pages/Register.tsx` | Duplicate check before insert, include email/aadhaar in payload |
| `src/pages/Clients.tsx` | Email field, duplicate check, requirements sub-panel, revenue section |
| `src/components/EditClientDialog.tsx` | Add email field |
| `src/pages/EditMaid.tsx` | Add email field |
| `src/pages/MaidProfile.tsx` | Show aadhaar, email, revenue card |
| `src/components/DuplicateDetectedDialog.tsx` | **New** — reusable dialog for duplicate warnings |
| `src/components/ClientRequirements.tsx` | **New** — requirements list + add form for a client |
| `src/components/RevenueTracker.tsx` | **New** — revenue entries list + add form (admin only) |
| `src/types/maid.ts` | Add email, aadhaar_number to MaidProfile; add ClientRequirementEntry type |

