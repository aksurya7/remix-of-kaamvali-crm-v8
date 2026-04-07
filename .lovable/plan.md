

# Plan: Dependent Religion → Community Dropdown System

## What's Changing

Add a **Community** field that dynamically shows options based on the selected **Religion**. This applies to:
- Maid registration (BasicInfoStep)
- Maid edit dialog (EditMaidDialog)
- Client maid preferences (MaidPreferencesForm — already has `pref_caste` field)
- Maid profile display
- Maid filter

**No existing functionality will be changed.** Religion dropdown stays as-is (SmartSelect). We add a new dependent Community dropdown next to it.

## Data Design

### Static mapping in `src/data/fieldDefaults.ts`

Add a `COMMUNITY_BY_RELIGION` map:

```
Hindu → Marathi, Gujarati, Rajasthani, South Indian, North Indian, Brahmin, Baniya, Kshatriya, Scheduled Caste, Scheduled Tribe, OBC, Other
Muslim → Sunni, Shia, Bohra, Pathan, Ansari, Sheikh, Syed, Other
Christian → Catholic, Protestant, Syrian Christian, Evangelical, Other
Sikh → Jat Sikh, Khatri, Ramgarhia, Mazhabhi, Other
Buddhist → Ambedkarite, Theravada, Mahayana, Other
Jain → Digambara, Shwetambara, Other
Parsi → Parsi
Other → Other
```

### Database

- **Migration**: Add `community` column (text, nullable) to `maids` table.
- Clients already have `pref_caste` column — we rename the label to "Community" in UI only (no DB change needed).

## Implementation

### 1. New shared component: `src/components/shared/CommunitySelect.tsx`

A small component that:
- Takes `religion` (string) and `value`/`onChange` props
- Looks up `COMMUNITY_BY_RELIGION[religion]` to get options
- Renders a SmartSelect-like dropdown with those options + "Other" free-text
- If religion is empty/null, shows disabled state with "Select religion first"
- When religion changes, resets community value if current value isn't in the new list

### 2. File changes

| File | Change |
|------|--------|
| `src/data/fieldDefaults.ts` | Add `COMMUNITY_BY_RELIGION` constant |
| `src/components/shared/CommunitySelect.tsx` | New shared dependent dropdown component |
| `src/components/registration/BasicInfoStep.tsx` | Add Community field below Religion, using `CommunitySelect` with `data.religion` as driver |
| `src/components/EditMaidDialog.tsx` | Add Community field next to Religion using same component |
| `src/components/shared/MaidPreferencesForm.tsx` | Replace plain text `pref_caste` Input with `CommunitySelect` driven by `form.pref_religion` |
| `src/pages/MaidProfile.tsx` | Display community value if present |
| `src/pages/PublicMaidProfile.tsx` | Display community value if present |
| **Migration SQL** | `ALTER TABLE maids ADD COLUMN community text;` |

### 3. Behavior rules

- Community resets to empty when Religion changes (if current value not in new list)
- "Other" option always available for free-text entry
- Community is optional (not mandatory)
- Existing `pref_caste` DB column reused for client preferences (just relabeled in UI)

