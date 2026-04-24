---
name: couple-worker-module
description: Couple flow uses same 5-step single wizard with A/B tabs; A/B fully independent for services + skills + cook + docs; shared work/salary/area/lead source/availability
type: feature
---
# Couple Worker Module

When `worker_type=couple`, `Register.tsx` swaps the single Step components for `CoupleWizard`, which renders Worker A and Worker B in A/B tabs and a shared block for couple-level fields.

## Per-worker (FULLY INDEPENDENT)
Worker A and Worker B each have their own:
- **Identity**: name, phone, aadhaar_number, age, gender, photo
- **Services + primary service** (Step 2): A → main `services` + `primary_service` columns; B → stored in `partner_skills_detailed.__meta.services` and `.primary_service`
- **Skills per service** (Step 2): A → `skills` JSONB; B → `partner_skills_detailed[serviceKey]`
- **Cook details** (cuisines/dishes): A → `cook_details`; B → `partner_skills_detailed.__meta.cook_details`
- **Personal** (Step 4): alt_phone, email, date_of_birth, religion, community, native_place, marital_status, marriage_anniversary, divorce_notes, caller_notes
- **Documents** (Step 5): aadhaar front/back, photo, extra_documents, languages, languages_detailed, experience_years, experience_notes
Worker B writes via a key-mapping `Proxy` (A_TO_B in CoupleWizard) that rewrites field names to `partner_*` columns on read+write so the same Step components are reused.

## Shared (couple-level — rendered ONCE)
work_type, work_hours, start_time, end_time (Step 2 via `WorkTypeHoursSelector`), salary_min, salary_max, work_areas, lead_source, lead_source_detail, address_*, current_address, available_now, available_from, joining_urgency, already_working, current_salary, salary_negotiable, pet_friendly, pet_types_handled, both_live_in.

## Work type/hours logic (shared `WorkTypeHoursSelector`)
- **Part Time** → hides hours dropdown; shows Start/End time; auto-derives `work_hours` from time diff.
- **Full Time** → hours dropdown with 6/7/.../15 presets; optional start/end time.
- **Live In** → auto-locks `work_hours = "24"`; hides hours dropdown; suppresses time pickers.

## Step layout
| Step | Layout |
|---|---|
| 1 Identity | Tabs A/B — both render `<Step1Identity/>` (B via proxy). Phone+Aadhaar dedup live for both. |
| 2 Service & Salary | Tabs A/B with INDEPENDENT services + primary + skills per worker. Below tabs: SHARED `WorkTypeHoursSelector` + `SalaryRangeSelector` + work area + `LeadSourceSelector`. |
| 3 Availability | Shared `<Step3Availability/>` (couple-level). |
| 4 More Details | Tabs A/B — both render `<Step4MoreDetails/>` (B via proxy). Address stays shared. |
| 5 Documents | Tabs A/B — both render `<Step5Documents/>` (B via proxy with `worker_type` masked). Pet-friendly stays shared. |

## Reused shared modules (single source of truth)
`Step1Identity, Step2ServiceSalary, Step3Availability, Step4MoreDetails, Step5Documents, ServiceSelector, PrimaryServiceSelector, WorkTypeHoursSelector, SalaryRangeSelector, LeadSourceSelector, AddressBlock, DOBAgeInput, MaritalStatusSelector, CommunitySelect, SmartCombobox, SmartSelect`. Hooks: `useSkills, useServiceCategories, useReligions, useLeadSources, useSalaryPresets, useWorkTypes`.

## Validation (`coupleStepError`)
- Step 1: both A & B require name + valid 10-digit phone (errors prefixed `Worker A:` / `Worker B:`).
- Step 2: A requires ≥1 service + ≥1 skill per service; B requires ≥1 service + ≥1 skill per service (independent); shared requires work_type, work_hours (unless live_in), and work_areas.

## Dedup on submit (`Register.tsx → handleSubmit`)
- Worker A: `phone` + `aadhaar_number` checked against `phone`/`aadhaar_number` columns.
- Worker B: `partner_phone` + `partner_aadhaar_number` checked against BOTH `phone`/`partner_phone` and `aadhaar_number`/`partner_aadhaar_number` via `.or()` — catches clashes with any existing single OR couple.

## Files
- `src/components/registration/CoupleWizard.tsx` — A/B tabs + independent Step 2 + shared block + proxy for steps 1/4/5
- `src/components/shared/WorkTypeHoursSelector.tsx` — shared work-type/hours module with PT/FT/Live-In logic + auto duration
- `src/components/registration/Step2ServiceSalary.tsx` — single-mode Step 2; uses `WorkTypeHoursSelector`
- `src/pages/Register.tsx` — branches single vs couple, runs B-side dedup, persists `partner_skills_detailed.__meta.{services, primary_service, cook_details}`
