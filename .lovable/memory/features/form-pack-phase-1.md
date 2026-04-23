---
name: form-pack-phase-1
description: Maid + client form upgrades — DB-driven salary presets, lead sources, marital status, DOB+age, section-edit dialogs
type: feature
---
# Form Pack Phase 1

## Schema
- maids: + marital_status, divorce_notes, salary_min, salary_max
- clients: + marital_status, lead_source, lead_source_detail
- New tables: salary_presets (work_type, amount), lead_sources (name, category)

## Components (reusable)
- SalaryRangeSelector — min/max combobox per work_type, custom amounts go to field_suggestions for admin
- MaritalStatusSelector — Single/Married/Divorced/Widow + conditional anniversary/divorce_notes
- DOBAgeInput — DOB picker auto-calculates age, age editable, validates 18-80
- LeadSourceSelector — DB-driven by category ('maid'|'client'), shows detail field for Reference/Existing Maid/Other
- SectionEditDialog — wrapper for partial-update mini dialogs (with mandatory change reason)

## Hooks
- useSalaryPresets(workType?) — active presets sorted by amount
- useLeadSources(category) — active sources for category + 'both'

## Admin
- AdminSettings → Form Pack tab: SalaryPresetsManager, LeadSourcesManager
- Both support add/toggle active/delete with category tabs

## Wired into
- BasicInfoStep (maid registration)
- EditMaidDialog (replaces hardcoded lead source enum, age input, salary input)
- Step4Commercial (client lead source)

## Backward compat
- maids.salary_expectation kept and synced to salary_max on save
- Old hardcoded LeadSource enum still exists in types/maid.ts but UI is fully DB-driven
