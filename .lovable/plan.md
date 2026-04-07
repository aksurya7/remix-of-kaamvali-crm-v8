

# Fix Plan: Multiple UX Improvements + Build Error

## 1. Fix Build Error — ChatAssistant.tsx
Cast `data` as `any` on lines 258 and 262 to fix TypeScript strict typing with Supabase's `RejectExcessProperties`.

## 2. Work Hours Dropdown — Context-Sensitive Options
In `SkillsStep.tsx`, replace the single `WORK_HOURS_OPTIONS` dropdown with filtered options based on `work_type`:
- **Part Time**: 0.5, 1, 2, 3, 4, 5, 6 hours
- **Full Time**: 6, 7, 8, 9, 10, 11, 12, 13, 14, 15 hours
- **Live In**: Auto-set to 24, dropdown disabled

When user changes work type, auto-clear incompatible work_hours value.

## 3. Edit Maid — Full Page Instead of Dialog
- Create a new route `/maid/:id/edit` in `App.tsx`
- Create `src/pages/EditMaid.tsx` — reuses the same step components (`BasicInfoStep`, `LocationStep`, `ServiceSelectionStep`, `SkillsStep`, `DocumentsStep`) pre-populated with existing maid data
- In `MaidProfile.tsx`, change Edit button to navigate to `/maid/${id}/edit` instead of opening `EditMaidDialog`
- Keep change tracking and reason dialog on save
- Remove `EditMaidDialog.tsx` usage from MaidProfile

## 4. Cook Diet Type — Multi-Select Checkboxes
In `SkillsStep.tsx` `CookExtras`, replace the single `Select` dropdown for Diet Type with checkboxes:
- Veg, Non-Veg, Vegan, Jain, Eggetarian
- Store as array in `diet_type` (e.g. `["veg", "jain"]`)

## 5. CAC — Conditional on Lead Source
In `DocumentsStep.tsx`:
- Hide Acquisition Cost field by default
- Show only when `lead_source === "referral"`
- When referral: show radio "Free Referral" / "Paid Referral"
- If Paid: show cost input
- If Free: set cost to 0

## 6. "Other" Input Fields — Show Only When Selected
In `BasicInfoStep.tsx` (religion field) and anywhere else an "Other" custom input is always visible:
- Hide the custom input box by default
- Only show when user selects "Other" from the dropdown

## 7. ReadinessDialog — "Not Ready" Goes to Dashboard
In `Register.tsx`, when user clicks "Not Ready" in the readiness dialog, navigate to `/` (dashboard) instead of just closing the dialog.

## 8. Skills Validation — Require At Least 1 Skill Per Service
In `Register.tsx` `canNext()` for step 3: check that every selected service has at least 1 skill. Show inline warning in `SkillsStep.tsx` for services missing skills.

## Database Changes
None required — all changes are frontend logic.

## Files to Edit

| File | Changes |
|------|---------|
| `src/pages/ChatAssistant.tsx` | Cast data as `any` (lines 258, 262) |
| `src/components/registration/SkillsStep.tsx` | Context-sensitive work hours, diet type checkboxes, skill validation warnings |
| `src/pages/EditMaid.tsx` | **New file** — full-page edit using registration step components |
| `src/App.tsx` | Add `/maid/:id/edit` route |
| `src/pages/MaidProfile.tsx` | Navigate to edit page instead of dialog |
| `src/components/registration/DocumentsStep.tsx` | Conditional CAC (referral → free/paid) |
| `src/components/registration/BasicInfoStep.tsx` | Hide "Other" input unless selected |
| `src/pages/Register.tsx` | Skills validation in canNext(), "Not Ready" navigates to dashboard |

