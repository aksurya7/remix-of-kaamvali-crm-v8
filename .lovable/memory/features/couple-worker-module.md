---
name: couple-worker-module
description: Couple v3 — dedicated 4-step CoupleWizard with equal Worker A/B split (no partner-addon UI)
type: feature
---
# Couple Worker Module v3

## Architecture
- **Storage**: A → main columns (name, phone, gender, age, aadhaar_number, skills, languages, documents). B → partner_* columns (partner_name, partner_phone, partner_gender, partner_age, partner_aadhaar_number, partner_skills_detailed, partner_languages, partner_documents). No data migration — old records auto-map.
- **Flow**: Dedicated `CoupleWizard.tsx` (4 steps: Names → Worker Details → Work & Skills → Documents) replaces standard 5-step flow when `worker_type = couple`. Caller can flip via worker-type chip switcher at top of Register page; step resets to 0.
- **Equality**: Both workers shown as side-by-side `WorkerCard`s (rose=A, blue=B) with identical fields. No "partner addon" framing.

## Display
- `coupleDisplay.ts` helper provides `displayName`, `hasCoupleSkill`, `topSkillsPerWorker`.
- MaidList / SuggestedMaids / PublicMaidProfile show "Shilpa + Aman" + COUPLE badge + per-worker skill lines + "combined" salary label.

## Match scoring (`workerTypeBoost`)
Exact match +15, generic single +10, couple↔couple +15, mismatches −5 to −10. `either` = 0.

## Files
- `src/components/registration/CoupleWizard.tsx` (new)
- `src/lib/coupleDisplay.ts`
- `src/pages/Register.tsx` (swaps wizard when couple)
- `src/components/registration/WorkerTypeBlock.tsx` (legacy single-flow couple block, still used)
- `src/lib/matchScoring.ts`
