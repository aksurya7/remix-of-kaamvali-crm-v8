---
name: couple-worker-module
description: Maid + client requirement support for single/couple workers with partner details and match prioritization
type: feature
---
# Couple Worker Module

## Maid side (registration Step 1)
`WorkerTypeBlock.tsx` adds Worker Type selector: `single_female | single_male | couple` (default `single_female`).
When `couple`: shows Partner Details — partner_name, partner_age, partner_phone (optional 10-digit), partner_skills (multi: Driver/Gardening/Watchman/Cook/Cleaning/Caretaker/Other), both_live_in switch.
Hidden entirely when not couple.

## DB columns (migration 20260424_*)
- maids: `worker_type text default 'single_female'`, `partner_name text`, `partner_age int`, `partner_phone text`, `partner_skills text[]`, `both_live_in bool default false`
- client_requirements: `needs_worker_type text default 'either'` ("single" | "couple" | "either")

## Client requirement form
Selector "Need Worker Type" (Single / Couple / Either) added next to Work Type in `ClientRequirementsManager.tsx`.

## Match scoring
`matchScoring.ts` exports `workerTypeBoost(maid, req)`:
- need=couple → couple maids +15, non-couples −10 (strong prioritization)
- need=single → singles +5
- need=either → 0
`computeTotalScore` accepts `{ workerBoost }` and clamps to 100. Wired into `useSuggestedMatches` and `MatchEngine`.
