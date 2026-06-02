# Maid Profile — Information Architecture, Field Parity & Visibility Audit

> Pre-seed architecture pass for `profile_sections` / `profile_fields`.
> No code or seed migration is shipped from this document — implementation only after sign-off on A / B / C below.
> Sources: `src/pages/MaidProfile.tsx`, `src/components/profile/DynamicProfile.tsx`, `src/lib/profileFieldResolver.ts`, `src/pages/Register.tsx`, `src/components/registration/Step*.tsx`, `maids` table schema.

---

## 0. Current UX problems (confirmed in code)

| # | Issue | Where |
|---|---|---|
| 1 | Hero renders **twice** — once via `<DynamicProfile excludeSections=[…]>` as the `hero` slot (which still emits `<ProfileHero/>`), and again at the top of the **Skills & Docs** tab via another `<DynamicProfile/>`. | `MaidProfile.tsx` L196-205 + L233-240 |
| 2 | Section ownership is unclear: `SectionEditor` cards (identity / address / lead / ops / work) live in Overview & Work tabs, while `DynamicProfile` renders skills/documents/contact/availability/lead/notes blocks in Skills tab — **overlap with Overview** because the seed will include `lead`, `notes`, `availability` sections too. | `MaidProfile.tsx` L211-240 |
| 3 | Right-rail already shows `AvailabilityCard` + Performance + `AvailabilityTimeline`, but seeded `availability` section in DynamicProfile would render the same data again. | `MaidProfile.tsx` L295-311 |
| 4 | `excludeSections` uses brittle string keys — easy to drift when seed adds new section_keys. | `MaidProfile.tsx` L203, 238 |
| 5 | No single source of truth for **which surface owns which field** → guaranteed duplication after blind seed. | — |

---

## A. Final proposed tab / section ownership map

**Rule: every field belongs to exactly ONE surface.** `DynamicProfile` will be told which `section_key`s to render per tab via `includeSections` (additive, not exclude-based).

### Sticky Hero — owned by `<ProfileHero/>` only
DynamicProfile must **not** re-render the hero anywhere else.

| Field | Source |
|---|---|
| `photo_url` | maids |
| `name` (+ couple display) | resolver `name` |
| `maid_id` (KVL-MUM-…) | maids.maid_id |
| `primary_service` | resolver |
| `experience_years` | maids |
| `salary_range` (min–max) | resolver `salary` |
| `availability_text` (now / from / urgency) | resolver |
| `work_area` short (city/area only) | derived |
| `status` badge + Blacklist badge | maids.status |
| Quick actions: Call, WhatsApp, Share, PDF, Status, Blacklist, Delete | top bar |

Implementation: drop the `<DynamicProfile>`-in-hero hack; render `<ProfileHero/>` directly as the `hero` prop.

---

### Tab 1 — **Overview** (readable summary, no operational depth)
`section_key`s to include: `identity_summary`, `availability_summary`, `notes`

| Section | Fields |
|---|---|
| Identity summary | age, gender, DOB, marital_status, religion, community, native_place, languages (with proficiency), pet_friendly |
| Availability summary | availability_state, available_from, joining_urgency, already_working, current_salary, next_followup_date |
| Notes | caller_notes (read-only summary), worker_type |

Editors stay in tab as inline `SectionEditor` for `identity` only. Address, lead, ops move out.

---

### Tab 2 — **Work** (operational / matching)
`section_key`s: `services`, `work_pref`, `salary`, `cook_details` (only if cook is in services)

| Section | Fields |
|---|---|
| Services | services[] (chips), primary_service (badge) |
| Work preferences | work_type, work_hours, start_time, end_time, work_schedule (derived), acceptable_work_types[], acceptable_work_hours[], work_areas[] |
| Salary | salary_min, salary_max, salary_negotiable, current_salary, salary_expectation (legacy) |
| Cook details | diet_type, cuisines[], best_dishes |

`SectionEditor` for `work` stays here. Cook details only show if `services` includes `cook`.

---

### Tab 3 — **Skills & Docs**
`section_key`s: `skills`, `documents`

| Section | Fields |
|---|---|
| Skills | resolver `skills` — grouped by service, couple-aware (`coupleSkills`) |
| Documents | photo, aadhaar front/back, extra documents |

**No** other sections leak in here (current code dumps everything except 4 keys → causes the duplicate hero + everything-else dump bug).

---

### Tab 4 — **Contacts**
Existing `<MaidContactsCard/>` (unchanged) + new `section_key`: `referral_source`

| Section | Fields |
|---|---|
| Phones | phone, alt_phone, email, is_whatsapp flags, primary_backup |
| Additional contacts | maid_contacts[] table (relationship, name, phone) |
| Address | address_flat, building, landmark, area, city, state, pincode, current_address |
| Referral / source | lead_source, lead_source_detail, agency_name, referred_by_name, referred_by_phone, referral_entity_id |

Address moves from Overview → Contacts (it's reference data, not operational).

---

### Tab 5 — **Activity**
Pure transactional widgets. No `profile_fields` entries.
- AssignmentManager • ShareHistoryPanel • SharePipelineView • Replacement history • RevenueTracker • Tasks (planned)

---

### Tab 6 — **History**
Existing `<ChangeLogPanel/>` only. No fields.

---

### Right rail (unchanged)
AvailabilityCard, Performance counters, AvailabilityTimeline, Call/Hire buttons.
**Do not** add an `availability` section to DynamicProfile — rail owns it.

### Ownership matrix (no field is rendered in two surfaces)

```
Hero            : photo, name, id, primary_service, experience, salary_range, availability_text, work_area_short, status
Overview        : identity_summary, availability_summary (read-only), notes
Work            : services, work_pref, salary_detail, cook_details
Skills & Docs   : skills (grouped), documents
Contacts        : phones, additional contacts, full address, referral/source
Activity        : assignments, shares, replacements, revenue, tasks (no fields)
History         : change_logs (no fields)
Right rail      : availability live state, performance, timeline, quick CTAs
```

---

## B. Structured field parity findings

Comparing **what registration captures** → **what gets persisted** → **what resolver expects** → **what UI shows**.

### 🔴 Critical mismatches (would survive a naive seed)

| # | Field | Captured (Register) | Persisted (DB) | Resolver expects | Result |
|---|---|---|---|---|---|
| 1 | **Languages + proficiency** | `languages_detailed: [{ lang, level }]` (Step5) | ❌ Only `languages: string[]` written to DB (`Register.tsx` L208). `languages_detailed` discarded. | `languages_detailed: [{ language, proficiency }]` then falls back to flat array | **Proficiency lost at save time** + **key-name shape mismatch** (`lang/level` vs `language/proficiency`). Profile can never show "Hindi (Fluent)". |
| 2 | **Documents** | `documents` JSONB array of `{type, url, name}` where types = `maid_photo`, `aadhaar_front`, `aadhaar_back`, `other` | `documents: jsonb[]`, plus `photo_url` separately on column | Resolver reads top-level columns `aadhaar_front_url`, `aadhaar_back_url`, `extra_documents` — **none exist** | Aadhaar front/back & extras **never render** even though they're stored. Only `photo_url` (separate column) works. |
| 3 | **Work areas** | `work_areas: string[]` in form | Saved as `work_area: text` (comma-joined, L136) | Resolver tries `work_areas` (array) then splits `work_area` string — works | Round-trips OK but loses any commas inside an area name. Cosmetic. |
| 4 | **Pet counts** | Only `pet_friendly` + `pet_types_handled[]` captured | Same | Resolver checks `pet_counts` object first → empty | Will show "Pet-friendly" string, never per-pet counts. Acceptable but document it. |

### 🟢 Shapes that round-trip correctly
- `skills` JSONB `{ service_key: [skill names] }` → resolver builds groups ✓
- `cook_details` `{ diet_type, cuisines[], best_dishes }` → resolver kv block ✓
- `services[]` text[] → resolver chips ✓
- Address column-set (`address_flat`/`building`/`landmark`/`area`/`city`/`state`/`pincode`) → `composeAddress()` ✓
- Salary range (`salary_min`/`salary_max` + `salary_negotiable`) ✓
- Availability (`available_now`, `available_from`, `joining_urgency`, `already_working`, `current_salary`) ✓
- Partner skills (`partner_skills_detailed` JSONB) → couple skill bundle ✓
- Lead source (`lead_source` + `lead_source_detail`) ✓

### 🟡 Recommended fixes BEFORE seeding (registration changes, ~tiny)
You said no registration changes — these are the only ones I'd push back on, because seeding fields that **cannot** render is misleading:

1. **Languages**: persist `languages_detailed` to DB. Add a `languages_detailed jsonb` column (or store inside an existing JSONB) and rename `lang/level` → `language/proficiency`. Without this, the "Hindi → Fluent" requirement is unmet.
2. **Documents**: either (a) add resolver branch that reads `documents[]` JSONB and maps `type → label` (no schema change, no registration change — **recommended**, purely resolver patch), or (b) lift aadhaar/extras into typed columns. Option (a) is reversible and matches your constraint.

**Decision needed from you:** OK to (a) patch resolver-only for documents, and (b) add `languages_detailed jsonb` + tiny Register.tsx write line for proficiency? Both are reversible, no UX surface change beyond the bug fix.

---

## C. Recommended visibility defaults

Three explicit layers mapped to existing flags + the `company_settings.public_visibility_allowlist`:

| Layer | DB mechanism | Who sees it |
|---|---|---|
| **Internal only** | `profile_fields.is_visible_internal=true`, `is_visible_client=false`, and NOT in `public_visibility_allowlist` | Logged-in team only |
| **Team + Client share** | `is_visible_internal=true`, `is_visible_client=true`, NOT in allowlist | Internal users + recipients of a private share link (`maid_profile_shares`) |
| **Public share allowed** | all three: internal=true, client=true, key listed in `company_settings.public_visibility_allowlist` | Anyone with the public URL |

### Default classification per field (seed values)

| Field | Internal | Client share | Public |
|---|:-:|:-:|:-:|
| name, photo_url, primary_service, services, experience_years, salary_range, availability_text, work_area (area+city), languages, skills, work_type, work_hours, cook_details, pet_friendly | ✅ | ✅ | ✅ |
| age, gender, religion, community | ✅ | ✅ | ✅ |
| salary_min/max separately, joining_urgency | ✅ | ✅ | ✅ |
| start_time / end_time | ✅ | ✅ | ❌ |
| native_place, marital_status, DOB | ✅ | ✅ | ❌ |
| current_address composed (without flat/building) | ✅ | ❌ | ❌ |
| address_flat, address_building, address_landmark, pincode | ✅ | ❌ | ❌ |
| **phone, alt_phone, email** | ✅ | ❌ | ❌ (CTAs route to agency phone via `contact_routing`) |
| **aadhaar_number, aadhaar_front, aadhaar_back** | ✅ (only admin/manager_head can `canDownloadDocs`) | ❌ | ❌ |
| extra_documents | ✅ | ❌ | ❌ |
| caller_notes | ✅ | ❌ | ❌ |
| lead_source, lead_source_detail, referred_by_*, agency_name, acquisition_cost | ✅ | ❌ | ❌ |
| status, blacklist_*, deleted_at | ✅ | ❌ | ❌ |
| times_shared / shortlisted / hired | ✅ | ❌ | ❌ |
| partner_aadhaar_number, partner_documents | ✅ (admin) | ❌ | ❌ |
| partner_name, partner_age, partner_skills, both_live_in | ✅ | ✅ | ✅ |
| current_salary | ✅ | ✅ | ❌ |
| salary_negotiable | ✅ | ✅ | ✅ |
| change_logs / availability_history | ✅ | ❌ | ❌ |

`public_visibility_allowlist` already in DB matches the ✅✅✅ row — keep as-is, no edits to `company_settings` needed.

---

## Proposed implementation order (after your sign-off on A/B/C)

1. **Patch resolver** (option (a) above) for documents — pure logic, no DB.
2. **Optional micro-fix** for languages proficiency persistence (1 column + 1 line in Register.tsx) — only if you approve.
3. **Refactor `MaidProfile.tsx`** to:
   - Render `<ProfileHero/>` directly as the hero (no DynamicProfile in hero).
   - Pass `includeSections` (new prop) to each tab's `<DynamicProfile/>` instead of `excludeSections`.
4. **Seed `profile_sections` + `profile_fields`** using the section_keys from section A and visibility flags from section C. Single migration, reversible by one `DELETE … WHERE entity_type='maid'`.
5. Repeat for **Client** profile in a follow-up pass (you already noted this).

---

## Open decisions for you

1. ✅ Approve ownership map (A) — any sections to merge/split?
2. ✅ Approve the two micro-fixes in (B) — resolver patch for documents, and languages_detailed persistence?
3. ✅ Approve visibility defaults (C) — anything to flip?
4. After approval, I'll ship steps 1–4 in one go.
