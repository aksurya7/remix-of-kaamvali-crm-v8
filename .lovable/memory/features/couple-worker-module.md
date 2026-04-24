---
name: couple-worker-module
description: Couple flow delegates to the SAME single Step components via a Worker-B key proxy (zero duplicated form code)
type: feature
---
# Couple Worker Module — true delegation to single-step components

When `worker_type=couple`, `Register.tsx` swaps the single Step components for `CoupleWizard`, which renders the **exact same `Step1Identity`, `Step2ServiceSalary`, `Step3Availability`, `Step4MoreDetails`, `Step5Documents` components** — once for Worker A directly, once for Worker B through a key-mapping `Proxy` that rewrites field names to `partner_*` columns.

## Why this matters
- ✅ **Zero duplicated form code** — both workers use the same production modules.
- ✅ **Phone + Aadhaar dedup checks work for BOTH workers** (Step1Identity reads `data.phone` / `data.aadhaar_number`; the proxy maps those to `partner_phone` / `partner_aadhaar_number` for Worker B).
- ✅ **Identical validation, identical UI, identical UX** between Worker A and Worker B.
- ✅ Adding a new field to single registration automatically appears for both Couple workers.

## Key map (`A_TO_B`)
Anything in this map is per-worker; everything else is shared.
- Identity: `name, phone, aadhaar_number, age, gender`
- Personal: `alt_phone, email, date_of_birth, religion, community, native_place, marital_status, marriage_anniversary, divorce_notes, caller_notes`
- Documents: `aadhaar_front_*, aadhaar_back_*, photo_*, maid_photo_*, extra_documents, languages, languages_detailed, experience_years, experience_notes`

## Shared (couple-level — written once)
`services, primary_service, skills_*` (A only — B uses `partner_skills_detailed`), `work_type, work_hours, salary_min/max, salary_negotiable, work_areas, address_*, current_address, lead_source, lead_source_detail, available_now, available_from, joining_urgency, already_working, current_salary, pet_friendly, pet_types_handled, both_live_in`

## Step layout
| Step | Layout |
|---|---|
| 1 Identity | Tabs A/B — both render `<Step1Identity/>` (Worker B via proxy) |
| 2 Service & Salary | Tabs A/B — both render `<Step2ServiceSalary/>`. Worker B's tab edits skills only (mapped to `partner_skills_detailed[svc]`); shared fields fill once on A's tab |
| 3 Availability | Shared — single `<Step3Availability/>` |
| 4 More Details | Tabs A/B — both render `<Step4MoreDetails/>` (Worker B via proxy). Address stays shared (not in proxy map) |
| 5 Documents | Tabs A/B — both render `<Step5Documents/>` (Worker B via proxy with `worker_type` masked so the inner couple block doesn't double-render). Pet-friendly stays shared |

## Reused production modules (no duplication)
`Step1Identity, Step2ServiceSalary, Step3Availability, Step4MoreDetails, Step5Documents, ServiceSelector, PrimaryServiceSelector, SalaryRangeSelector, LeadSourceSelector, AddressBlock, DOBAgeInput, MaritalStatusSelector, CommunitySelect, SmartCombobox, WorkTypeHoursSelector` (via Step2), hooks `useSkills, useServiceCategories, useReligions, useLeadSources, useSalaryPresets`.

## Validation (`coupleStepError`)
Step 1: requires both A & B name + valid 10-digit phone (errors prefixed `Worker A:` / `Worker B:`).
Step 2: shared services + work_type + work_hours + work_areas, AND ≥1 skill per service for both workers.
Steps 3-5: optional.

## Dedup on submit (`Register.tsx → handleSubmit`)
- Worker A: `phone` + `aadhaar_number` checked against `phone` and `aadhaar_number` columns.
- Worker B: `partner_phone` + `partner_aadhaar_number` checked against BOTH `phone` and `partner_phone` (via `.or()`), same for aadhaar — so a B clash with any existing single OR couple is caught.

## Files
- `src/components/registration/CoupleWizard.tsx` — proxy + 5 thin step wrappers
- `src/pages/Register.tsx` — passes `step` + `phoneError` to CoupleWizard, uses `COUPLE_STEPS`, runs B-side dedup
