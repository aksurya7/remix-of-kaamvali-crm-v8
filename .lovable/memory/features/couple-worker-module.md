---
name: couple-worker-module
description: Couple registration v2 with full partner profile (skills/exp/languages/license), gender auto-derived, exact worker-type matching
type: feature
---
# Couple Worker Module v2

## Maid side (registration Step 1)
`WorkerTypeBlock.tsx`: Worker Type chips = `single_female | single_male | couple`. Replaces gender field (gender removed from UI; auto-derived: female/male/mixed).
When `couple`: Partner block shows partner_name, age, phone (optional), experience_years, partner_skills_detailed (per-service via same skills engine + custom additions), partner_languages, partner_driving_license, both_live_in.

## DB columns (additive)
- maids: `worker_type`, `partner_name`, `partner_age`, `partner_phone`, `partner_skills` (legacy), `partner_skills_detailed jsonb`, `partner_experience_years`, `partner_languages text[]`, `partner_driving_license bool`, `both_live_in`
- client_requirements: `needs_worker_type` ('single_female' | 'single_male' | 'couple' | 'either')

## Client requirement
"Need Worker Type" select: Single Female / Single Male / Couple / Any. When `couple`, salary range = combined package for both workers (relabeled, no schema change).

## Match scoring (`workerTypeBoost`)
- Exact match (need == maidType): +15
- "single" generic vs single_*: +10
- "couple" vs couple: +15; "couple" vs single: -10
- specific single_* vs couple: -8
- "either"/unset: 0
Wired into `useSuggestedMatches` and `MatchEngine`.
