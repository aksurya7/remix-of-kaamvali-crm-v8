# PHASE EDIT.1 — Canonical Section Edit Engine (Pilot)

Status: Shipped pilot — Maid Profile → Personal (identity) section.
Out of scope (deferred): Clients, Contracts, Requirements, Tasks, Payments,
Replacements, document uploads, partner/couple split, contract financials.

---

## 1. Goal

Replace the fragmented edit patterns documented in `PHASE_EDIT_AUDIT_1.md`
with ONE canonical section-based editing pipeline that future entities can
plug into without re-implementing diff / validation / audit logic.

---

## 2. Architecture Map

```text
┌──────────────────────────────────────────────────────────────┐
│  Page                                                        │
│  (e.g. MaidProfile.tsx)                                      │
│                                                              │
│   <SectionEditor entity="maid" sectionKey="identity" ...>    │
│           │                                                  │
│           ▼                                                  │
│   useSectionEditor(config, record)                           │
│           │                                                  │
│           ▼                                                  │
│   ┌──────────────┐    ┌─────────────────┐                    │
│   │ FieldEditor  │    │ EditReasonDialog │                   │
│   │ (per field)  │    │ (preset + note)  │                   │
│   └──────┬───────┘    └─────────┬───────┘                    │
│          │                      │                            │
│          ▼                      ▼                            │
│   ┌────────────────────────────────────┐                     │
│   │ editEngine.ts                      │                     │
│   │  buildDiff → validateChanges       │                     │
│   │   → saveEntityChanges              │                     │
│   │   → logEntityChanges (change_logs) │                     │
│   └────────────────────────────────────┘                     │
└──────────────────────────────────────────────────────────────┘
```

### Files created

| File | Role |
| ---- | ---- |
| `src/lib/edit/editEngine.ts` | `buildDiff`, `validateChanges`, `saveEntityChanges`, `logEntityChanges` — the only place that touches the DB. |
| `src/lib/edit/sectionFieldConfigs.ts` | Section + field metadata registry. `maid:identity` is the first entry. Reuses `maidsRegistry` labels + vocab sources. |
| `src/lib/edit/readFormat.ts` | Tiny formatter for read-mode display. |
| `src/hooks/useSectionEditor.ts` | Dirty tracking, validation, browser unload guard, commit orchestration. |
| `src/components/edit/FieldEditor.tsx` | Input renderer (text / number / date / select / chips / boolean / textarea). Pulls vocab from `is_active` rows of the configured table. |
| `src/components/edit/EditReasonDialog.tsx` | Mandatory reason capture with presets + free-text note. |
| `src/components/edit/SectionEditor.tsx` | Public component — read view, edit view, sticky save bar. |

### Files edited

| File | Change |
| ---- | ------ |
| `src/components/profile/DynamicProfile.tsx` | Added `excludeSections` prop so the dynamic renderer can yield a section to the canonical editor. |
| `src/pages/MaidProfile.tsx` | Renders `<SectionEditor entity="maid" sectionKey="identity" />`; excludes `identity` from `DynamicProfile`. |

---

## 3. Diff pipeline

`buildDiff(original, next, fieldKeys)` returns `FieldChange[]` where each
entry contains `{ field, oldValue, newValue }`. Comparison uses a normalize
step that:

- Treats `null`, `undefined`, and `""` as equivalent (prevents false-positive
  diffs on `null → ""` toggling from controlled inputs).
- Sorts arrays before stringifying so chip order changes don't register as
  edits.
- JSON-encodes plain objects.

The save patch only contains changed columns, so concurrent edits to fields
NOT in this section are preserved — solves the "giant form clobbers other
people's writes" problem flagged in the audit.

---

## 4. Validation

Validators live next to the field config (`EditorFieldConfig.validate`).
They run on Save (not on every keystroke) and return per-field error
messages, surfaced inline by `FieldEditor`. Pilot validators:

- `name` required.
- `age` numeric, 16–80.
- `aadhaar_number` exactly 12 digits when present.

`validateChanges()` is shared infra — future sections add a `validate` fn
on the field config and inherit error surfacing for free.

---

## 5. Audit logging

`logEntityChanges` writes one `change_logs` row per changed field:

| Column | Source |
| ------ | ------ |
| `entity_type` | `"maid"` (canonical entity key) |
| `entity_id`   | record id |
| `field_name`  | `"identity.gender"` — namespaced with section key for easier filtering |
| `old_value` / `new_value` | stringified |
| `reason`      | `"<preset>"` or `"<preset> — <note>"` |
| `changed_by`  | currently `"Admin"` placeholder (RLS uses authenticated role) |

This integrates with the existing `ChangeLogViewer` component without
schema changes.

---

## 6. UX behavior

- Section card defaults to **read mode** with a single `Edit` button.
- Clicking Edit swaps the section to input mode in-place — no layout jump,
  same spacing.
- Changed fields get an `• edited` marker + primary-color ring.
- Sticky bottom bar shows unsaved count + Discard / Save buttons.
- Save triggers validation → Reason dialog → commit → toast.
- Discard reverts to baseline immediately.
- Closing the tab while dirty triggers the browser's native unsaved warning
  via `beforeunload`.

---

## 7. Registry-driven fields

The pilot consumes:

- Labels + vocab source from `src/lib/filters/registries/maidsRegistry.ts`.
- Vocab options fetched live from the matching table (`genders`,
  `religions`, `communities`, `marital_status`) filtered by `is_active`.

Adding a new editable section is a config-only change in
`sectionFieldConfigs.ts` — no new components.

---

## 8. Deprecated entry points (NOT removed yet)

The following remain functional and continue to work — incremental
migration only.

| Legacy path | Status |
| ----------- | ------ |
| `src/pages/EditMaid.tsx` (5-step wizard) | Active — used by `Edit` button in the top toolbar. Will be retired once all sections migrate. |
| `src/components/EditMaidDialog.tsx` (giant modal) | Active in some list contexts. To audit usage and replace. |
| `src/components/shared/SectionEditDialog.tsx` | Earlier prototype — superseded by `SectionEditor`. Keep until callers (if any) are migrated. |
| Inline `supabase.from("maids").update(...)` in `MaidProfile.tsx` `updateStatus` | Status flips still bypass the engine (intentional — out of pilot scope). |

---

## 9. Reusable primitives

These are the contracts future entities should use:

```ts
saveEntityChanges(ctx: SaveContext, changes: FieldChange[]): Promise<SaveResult>
buildDiff(original, next, fields): FieldChange[]
validateChanges(next, validators): ValidationError[]
logEntityChanges(ctx, changes): Promise<void>
useSectionEditor({ entity, recordId, config, record, onSaved })
<SectionEditor entity sectionKey recordId record onSaved />
```

To onboard a new section:

1. Add `<entity>:<section>` entry to `SECTION_EDIT_CONFIGS`.
2. Add the entity table to `TABLE_MAP` in `editEngine.ts` if not present.
3. Drop `<SectionEditor>` into the page.

---

## 10. Migration readiness

Ready to extend to:

- Maid → Work, Address, Lead, Couple (same table, just configs).
- Client → Identity, Preferences (already in `TABLE_MAP`).

Need new infra before extending to:

- **Contracts / Payments / Tasks / Replacements / Requirements** — add tables
  to `TABLE_MAP` and decide which columns are admin-only.
- **Skills / Documents / Cook Details** — these are JSON columns or arrays
  with bespoke editors; will need a `customRenderer` escape hatch on
  `EditorFieldConfig`.
- **Permissions** — RBAC gating per field (mentioned in audit) should hook
  into `useSectionEditor` before `commit` runs.

---

## 11. Risks / deferred items

- **Server-side enforcement**: RLS today is `USING (true)`. The audit flagged
  that frontend-only RBAC is insufficient. Pilot does NOT solve this; a
  follow-up phase should add a `change_logs` trigger on `maids`/`clients`
  and field-level policy checks.
- **Stale reads**: `useSectionEditor` baselines off the prop `record`. If a
  background refetch updates the record while the user is editing, the
  baseline does NOT refresh (intentional — would clobber user input). A
  future "remote changed" banner could surface this.
- **Optimistic locking**: Not implemented. Last writer wins on overlapping
  edits within the same section. The audit's open question (silent retry vs
  hard conflict) is still open.
- **`changed_by`**: Hardcoded `"Admin"`. Needs wiring to the auth context
  when the dev bypass is removed.
- **`SectionEditDialog`**: A near-duplicate older prototype still exists.
  Will be removed once callers are confirmed gone.

---

## 12. Verification

- Personal section renders identical data in read mode to the previous
  DynamicProfile rendering.
- Edit toggles in-place; sticky bar appears only when dirty.
- Saving validates, opens reason dialog, writes the patch, writes one
  `change_logs` row per changed field, and reflects the new values without
  a page reload.
- Tab close with unsaved changes shows the browser confirmation.
- Other sections (work, skills, documents, etc.) and all other toolbar
  actions (PDF, share, blacklist, delete, status select) are unchanged.
