---
name: couple-worker-module
description: Couple registration mirrors single 5-step flow with per-step Worker A/B tabs
type: feature
---
# Couple Worker Module — 5-step parity with Single

When `worker_type=couple`, `Register.tsx` swaps single Step components for `CoupleWizard` which exposes the SAME 5 steps (Identity → Service & Salary → Availability → More Details → Documents) using existing global modules.

## Per-step layout
| Step | Layout |
|---|---|
| 1 Identity | Tabs [Worker A | Worker B] — name, phone, aadhaar, age, gender |
| 2 Service & Salary | Shared (services, work type/hours, salary, location, lead source) + Tabs A/B for skills |
| 3 Availability | Shared (couple-level — reuses single `Step3Availability`) |
| 4 More Details | Tabs A/B for personal (DOB, religion, community, native, marital, alt phone, email, notes) + Shared `AddressBlock` |
| 5 Documents | Tabs A/B for Aadhaar/photo + per-worker languages + experience + Shared pet-friendly |

## Storage map
- **Worker A** → main columns: `name, phone, age, gender, aadhaar_number, skills_*, languages, experience_years, date_of_birth, religion, community, native_place, marital_status, marriage_anniversary, divorce_notes, alt_phone, email, caller_notes`
- **Worker B** → `partner_*` columns: `partner_name, partner_phone, partner_age, partner_gender, partner_aadhaar_number, partner_skills_detailed (jsonb), partner_languages, partner_experience_years, partner_date_of_birth, partner_religion, partner_community, partner_native_place, partner_marital_status, partner_marriage_anniversary, partner_divorce_notes, partner_alt_phone, partner_email, partner_notes, partner_documents (jsonb)`
- **Shared**: `work_type, work_hours, salary_min/max, work_areas, current_address + address_*, lead_source, available_now/from, joining_urgency, already_working, current_salary, salary_negotiable, pet_friendly, pet_types_handled`

## Reused global modules (no duplication)
`ServiceSelector`, `PrimaryServiceSelector`, `SalaryRangeSelector`, `LeadSourceSelector`, `SmartCombobox`, `AddressBlock`, `CommunitySelect`, `DOBAgeInput`, `MaritalStatusSelector`, `Step3Availability`, hooks `useSkills`, `useServiceCategories`, `useReligions`.

## Validation (`coupleStepError`)
Step 1: requires both A & B name + valid 10-digit phone (prefixed `Worker A:` / `Worker B:`).
Step 2: shared services + work_type + work_hours + work_areas, AND ≥1 skill per service for both workers.
Steps 3-5: optional.

## Files
- `src/components/registration/CoupleWizard.tsx` — step-driven 5-step couple flow
- `src/pages/Register.tsx` — passes `step` prop to CoupleWizard, uses `COUPLE_STEPS` (same labels as single)
