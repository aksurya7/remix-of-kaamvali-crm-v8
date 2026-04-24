---
name: maid-registration-5-step
description: Maid registration is a 5-step caller-first wizard with new availability columns
type: feature
---
# Maid Registration — 5-step wizard (caller-first)

Page: `src/pages/Register.tsx`. Steps in order:

1. **Identity** (`Step1Identity.tsx`) — Name, Phone, Aadhaar only (with realtime dup check).
2. **Service & Salary** (`Step2ServiceSalary.tsx`) — Services + primary, per-service skills (with custom add), Work type, Work hours, salary Min/Max via `SalaryRangeSelector`, Main Work Area, Lead Source.
3. **Availability** (`Step3Availability.tsx`) — `available_now`, `available_from`, `joining_urgency`, `already_working`, `current_salary`, `salary_negotiable`. All optional.
4. **More Details** (`Step4MoreDetails.tsx`) — Alt phone, email, DOB+age, gender, religion, community, native place, marital status, notes. Address block is collapsible inside this step.
5. **Documents** (`Step5Documents.tsx`) — Languages w/ proficiency, pet friendly, photo + Aadhaar uploads + extra docs, experience years/notes.

## DB columns added (migration 20260424_*)
maids: `available_now bool`, `available_from date`, `already_working bool`, `current_salary int`, `joining_urgency text`, `salary_negotiable bool`.

## Salary logic (no duplicates)
- Step 2 captures expectation Min/Max → `salary_min`, `salary_max`. `salary_expectation` is auto-mirrored to `salary_max` for backward compat.
- Step 3 captures `current_salary` (separate column) only when `already_working = true`.

## Validation per step
- Step 1: name + valid 10-digit phone required.
- Step 2: ≥1 service, ≥1 skill per service, work_type, work_hours, work_areas required.
- Steps 3-5: all optional.

## Edit flow
Single-page edit dialog (`EditMaidDialog.tsx`) is unchanged — wizard is registration-only.
