

# Audit: What Was Implemented vs. What Was Requested

## Your requests across messages (3-4 inputs before the last plan):

| # | Request | Status |
|---|---------|--------|
| 1 | Bulk delete limit (10 max, admin-controlled) | **NOT DONE** |
| 2 | Skills validation (at least 1 skill per selected service) | **DONE** in Register.tsx canNext() |
| 3 | Hide "Other" input boxes unless "Other" selected | **DONE** in BasicInfoStep.tsx |
| 4 | Client form: after enrolled, attach contract + payment screenshot | **NOT DONE** |
| 5 | CAC only visible for referral, free/paid toggle | **DONE** in DocumentsStep.tsx |
| 6 | "Not Ready" sends to dashboard | **DONE** in Register.tsx |
| 7 | Work hours context-sensitive (part time / full time / live in) | **DONE** in SkillsStep.tsx |
| 8 | Edit Maid full page instead of dialog | **DONE** — EditMaid.tsx created |
| 9 | Cook diet type multi-select checkboxes | **DONE** in SkillsStep.tsx |
| 10 | Client religion "Other" input hidden unless selected | **NOT DONE** — client form doesn't have this pattern applied |
| 11 | Build error fix (ChatAssistant.tsx) | **DONE** |

## What's Missing — Implementation Plan

### 1. Bulk Delete Limit (Admin-Controlled)
- Add `bulk_delete_limit` column to `company_settings` (default 10) via migration
- In `MaidList.tsx` and `Clients.tsx`: before bulk soft-delete, fetch limit from `company_settings`, block if `selectedCount > limit` with toast error
- In `AdminSettings.tsx`: add "Bulk Delete Limit" number input in the Company tab

### 2. Client Form — Contract & Payment Screenshot After Enrolled
- In `Clients.tsx` "Add New" form: add conditional section when `enrolled_status === "enrolled"` with:
  - Contract date field
  - File upload for contract document
  - File upload for payment screenshot
- Add `payment_screenshot_url` and `contract_document_url` columns to `clients` table via migration

### 3. Client Form — Religion "Other" Pattern
- In `Clients.tsx`, find religion dropdown (if exists) and apply same hide-until-Other pattern as BasicInfoStep
- Check Edit Client dialog too

### Database Migration
```sql
ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS bulk_delete_limit integer DEFAULT 10;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS payment_screenshot_url text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS contract_document_url text;
```

### Files to Edit
| File | Changes |
|------|---------|
| `src/pages/MaidList.tsx` | Enforce bulk delete limit |
| `src/pages/Clients.tsx` | Enforce bulk delete limit + enrolled contract/payment upload + religion Other fix |
| `src/pages/AdminSettings.tsx` | Add bulk delete limit setting |
| `src/components/EditClientDialog.tsx` | Religion Other fix if applicable |
| Migration SQL | Add 3 columns |

