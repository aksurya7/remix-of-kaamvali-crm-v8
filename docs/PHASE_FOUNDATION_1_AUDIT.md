# Phase Foundation.1 — Empty-State Audit & Seed Coverage

## Vocabulary → Module Dependency Map

| Vocabulary table   | Seeded? | Default? | Filters consuming it                            | Forms consuming it                                | Previous empty-state risk |
|--------------------|:-------:|:--------:|--------------------------------------------------|---------------------------------------------------|---------------------------|
| pipeline_stages    | ✅ 7    | per-cat  | Clients, Requirements, Replacements registries  | Stage change dialogs, Kanban board                | Empty Kanban, broken stage badges, no progression |
| service_categories | ✅ 8    | ✅       | Maids/Clients service filter, ServiceQuickFilter | Registration wizards, Match Engine, Requirements  | Service tabs empty, registration blocked |
| work_types         | ✅ 4    | full_time| Maids/Requirements filter                       | WorkTypeHoursSelector, MaidPreferencesForm        | Empty dropdown blocks save |
| religions          | ✅ 7    | Hindu    | Maids religion filter                           | ReligionSelect, registration Step1                | Cannot record religion |
| communities        | ✅ 15+  | —        | Community sub-filter                            | CommunitySelect (cascades from religion)          | Empty after religion picked |
| genders            | ✅ 3    | Female   | Maids gender filter                             | Registration, EditMaid, Match prefs               | Save fails with NOT NULL |
| lead_sources       | ✅ 11   | Phone Call | Maids/Clients lead filter                     | LeadSourceSelector (both categories)              | Lead attribution broken |
| salary_presets     | ✅ 36   | —        | Match Engine budget, Maids salary filter        | SalaryRangeSelector quick-pills                   | No quick salary entry |
| hold_reasons       | ✅ 5    | Need More Profiles | Clients filter                        | StageReasonDialog, On Hold flow                   | Cannot move to On Hold |
| lost_reasons       | ✅ 6    | Not Responding | Clients filter                            | StageReasonDialog, Lost flow                      | Cannot close as Lost |
| reason_catalog (replacement) | ✅ 8 | Performance Issue | Replacements filter            | ReplacementTracker, CreateContractDialog          | Replacement form had free-text only |
| reason_catalog (stage_change) | ✅ 5 | Client Request | Pipeline activity log                | StageReasonDialog                                 | Inconsistent reason taxonomy |
| reason_catalog (contract_cancel) | ✅ 5 | Mutual Agreement | Contracts filter                | Contract cancel dialog                            | No structured cancel reasons |
| reason_catalog (blacklist) | ✅ 6 | Fraud   | Maids/Clients blacklist filter                  | BlacklistDialog                                   | Free-text only |
| cuisines           | ✅ 8    | —        | Maids cuisine filter, Match Engine              | CuisinePicker (cook flow)                         | Cook profile incomplete |
| dishes             | ✅ 27   | —        | (none direct)                                   | CuisinePicker child                               | Empty dish dropdown after cuisine |
| custom_skills      | ➖ user-driven | — | Maids skills filter                          | SkillSelector, SkillGroups                        | Hierarchical skills already user-managed |

## Modules now operationally stable (previously fragile)

- **Pipeline / Kanban** — guaranteed 7 stages with category routing
- **Registration wizard** — service, work type, religion, gender, lead source defaults pre-selected
- **Match Engine** — salary presets, services, religion, languages all populated
- **Replacement flow** — structured reason taxonomy
- **Blacklist flow** — structured reason taxonomy
- **Contract cancel** — structured reason taxonomy
- **Filter chips on Explorer** — every vocabulary-backed dropdown now has options on first paint

## Modules still depending on user-entered data (intentional)

- `custom_skills` — service-specific skill catalog; user-managed by design
- `cities`, `areas`, `states`, `countries` — geographic data (out of scope for this seed)
- Profile sections/fields — admin-customized layout

## Protection mechanics

- **DB trigger** `protect_system_rows()` on all 14 vocab tables blocks `DELETE` when `is_system=true` and blocks `UPDATE` of `name` when `is_locked=true`.
- **Partial unique indexes** prevent multiple defaults per scope.
- **UI** hides delete button when `is_system`, makes name input read-only when `is_locked`, and shows 🔒 Core badge + ⭐ for defaults.

## Risks & migration sensitivity

- Existing custom rows with names matching seeds were upgraded to `is_system=true` via `ON CONFLICT DO UPDATE` — by design, since they represent the same concept.
- The `reason_catalog` table is new — its admin UI is **not yet wired** in this phase; seed data is queryable but a dedicated `ReasonCatalogManager` should be added next phase.
- `OptionsManager.tsx` (field_suggestions-based legacy) is untouched. It coexists with the new system but should be deprecated once all vocabularies move to the typed table model.

## Suggested next phases

1. **Foundation.2** — `ReasonCatalogManager` UI wired into AdminSettings; deprecate `field_suggestions` legacy.
2. **Foundation.3** — auto-default selection in all create forms (read `is_default=true` row on mount).
3. **Filter UX C.4** — empty-state copy in `ValueEditor` when `optionsSource` returns 0 rows (low priority now that seeds exist).
4. **Filter UX C.5** — per-chip operator picker (now safe; vocabularies stable).
5. **Filter UX C.6** — FilterNode tree (AND/OR groups).
