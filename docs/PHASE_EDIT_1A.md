# PHASE EDIT.1A — Inline Field Editing Refinement

## Goal
Refine the EDIT.1 canonical edit pilot from "section-wide edit mode" to
**field-level inline editing** without touching the canonical backend engine.

## What changed (UX)

| Before (EDIT.1) | After (EDIT.1A) |
|---|---|
| Section had a global **Edit** button that swapped the entire grid into input mode. | Section stays in stable read-mode; each field has a hover-revealed **pencil**. |
| Sticky bottom bar with unsaved count, single batched save. | Per-field Save/Cancel icons; Enter saves, Escape cancels. |
| Static `EDIT_REASON_PRESETS` list. | DB-driven `edit_reasons` vocabulary, scoped by category (maid / client / contract / payment / general), with `requires_note` enforcement. |
| Layout shifted (whole grid re-rendered). | Layout is identical between read and edit states — only one row's value cell mutates. |

## Backend (unchanged)
The canonical engine is the single source of truth and was **not** rewritten:
- `buildDiff`, `validateChanges`, `saveEntityChanges`, `logEntityChanges`
- Stale-overwrite protection (UPDATE only changed columns) still applies
- One `change_logs` row per field edit

## New primitives

### `InlineFieldEditor` (`src/components/edit/InlineFieldEditor.tsx`)
Reusable single-field inline editor.
- Renders a stable label + read value with a hover-only pencil icon
- On click, swaps the value cell with `FieldEditor` and shows ✓ / ✕ icons
- Keyboard: Enter = save, Escape = cancel (skipped for textarea/chips)
- Routes save through `saveEntityChanges` with the single-field diff
- Opens `EditReasonDialog` for mandatory reason capture
- Registers a `beforeunload` guard while dirty + editing
- Emits `onDirtyChange` so the parent section can render an "N editing" badge

### `useEditReasons` (`src/hooks/useEditReasons.ts`)
Loads active rows from `edit_reasons`, merges category-specific + `general`
pools (category-specific first, deduped by label).

### `EditReasonsManager` (`src/components/admin/EditReasonsManager.tsx`)
Admin CRUD for the new vocabulary. Surfaced in Admin Settings → Global Modules
as the **"📝 Edit Reasons"** tab. Supports category filter, add/rename, toggle
active, toggle `requires_note`. System rows cannot be deleted.

## Refactored

### `SectionEditor`
Now a thin wrapper that:
1. Looks up the section config
2. Renders the field grid using `InlineFieldEditor` per field
3. Aggregates dirty state for an "N editing" indicator
4. Has no section-wide edit/save bar anymore

### `EditReasonDialog`
- Drops the hard-coded preset list
- Loads reasons via `useEditReasons(category)`
- Disables Save when a `requires_note` reason is selected with empty note
- Receives a `category` prop from the inline editor (default = entity type)

## Schema

```sql
edit_reasons (
  id uuid pk,
  category text default 'general',  -- maid | client | contract | payment | general
  label text,
  is_active boolean default true,
  is_system boolean default false,
  requires_note boolean default false,
  sort_order int default 0,
  created_at timestamptz
)
```
- Unique on `(category, lower(label))`
- RLS: anyone can read; authenticated can manage (matches sibling vocab tables)
- Seeded with the 8 starter reasons from the spec

## Audit logging — preserved
Every inline save still produces a row in `change_logs` with:
`entity_id`, `entity_type`, `field_name = "<section>.<field>"`,
`old_value`, `new_value`, `reason` (`"<label> — <note>"` when note present),
`changed_by`, `created_at`.

## State model (per field)

```text
Read  ──pencil──▶  Editing
                  │   draft = value
                  │   dirty = buildDiff(value, draft).length > 0
                  ├── Esc / ✕ ─▶ Read (draft = value)
                  └── Enter / ✓ ─▶ validate
                                   ├── error ─▶ stay Editing
                                   └── ok ─▶ ReasonDialog
                                              ├── Cancel ─▶ Editing
                                              └── Confirm ─▶ saveEntityChanges
                                                              └── ok ─▶ Read (value = draft)
```

## Reusable for future entities
`InlineFieldEditor` is generic — any future section (client, contract,
payment, requirement, task, replacement) only needs:
1. Add a `SectionEditConfig` entry in `sectionFieldConfigs.ts`
2. Register the entity in the `TABLE_MAP` inside `editEngine.ts`
3. Render `<SectionEditor entity="..." sectionKey="..." record={...} />`

No new components required.

## Performance / stability
- Only the actively edited field rerenders inputs
- Vocab fetch is cached per `FieldEditor` instance and only runs while editing
  (input mounts only in edit mode)
- No section-level form state, no giant controlled form, no batched watchers
- Layout never shifts — read row and edit row occupy the same grid cell

## Deferred / not in scope
- Cascading the model to Clients/Contracts/Payments (next phase)
- Removing legacy `EditMaidDialog` / `EditClientDialog` / `EditMaid.tsx` page
- Moving audit logging into DB triggers
- RLS tightening for `change_logs` (still uses `USING (true)` like siblings)
- Optimistic concurrency / version columns
- Per-field role gating (e.g. salary edits restricted to admins)

## Risks
- `useSectionEditor` hook is now unused but kept for back-compat; safe to
  delete after a follow-up sweep.
- Old `EDIT_REASON_PRESETS` constant in `sectionFieldConfigs.ts` is also
  unused but kept until any external references are confirmed gone.
- `requires_note` enforcement is client-side only — same trust boundary as
  the rest of the edit pipeline today; revisit when audit moves to triggers.
