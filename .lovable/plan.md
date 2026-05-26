# Availability Lifecycle — Cleanup Plan

## Problems today
1. **3 disconnected fields, 3 save buttons** — State, Available From, Reason all save independently though they belong together. User can save State without From/Reason, hitting the DB validator and getting a red error.
2. **"Active" status vs "Available Now" state** — two separate concepts that look identical to the caller and cause confusion.
3. **Next Follow-up Date** — auto-computed silently; caller can't easily turn it into an actual reminder/task.
4. **Reason field shows UUID**, not the label (vocab not resolved in read mode).

## Proposed UX

Replace the 5 inline rows with **one orange "Update Availability" button** that opens a single guided dialog:

```text
┌─ Update Availability ─────────────────────┐
│ State:  [ Available Now ▾ ]               │
│                                            │
│ ── if state ≠ Available Now ──            │
│ Available From*:  [ 27/05/2026 ]          │
│ Reason*:          [ Gaon visit ▾ ]        │
│ Note:             [ ............... ]     │
│                                            │
│ ── Follow-up ──                           │
│ ☑ Create reminder task                    │
│   Date/Time: [ 24/05/2026  10:00 ]        │
│   Assign to: [ Last editor (auto) ▾ ]     │
│                                            │
│ Edit reason*: [ pick from edit_reasons ▾ ]│
│              [ Cancel ]  [ Save All ]     │
└────────────────────────────────────────────┘
```

One atomic save → updates maid row + inserts `manual_tasks` row if toggle on. History trigger fires once.

## Status vs State — disambiguation

| Concept | Field | Who sets it | Meaning |
|---|---|---|---|
| **Operational Status** | `maids.status` (active / inactive / on_hold) | Admin/Manager | Is this profile in our active roster? Inactive = archived, on_hold = paused by us |
| **Availability State** | `maids.availability_state` | Caller (daily ops) | Can she start work right now? When? |

**Fix**: Rename hero badge "Status" → **"Roster"** (Active/Inactive/On Hold). The "Available now" chip in hero stays — it reflects availability_state. Two different concerns, two different labels.

## Field-level changes
- **Read mode**: show Reason **label** (resolve via `edit_reasons` vocab), not UUID.
- Hide individual Available From / Reason / Follow-up rows from the inline grid — they only appear inside the dialog (and read-only summary card).
- Keep a compact **read-only summary**: `State · From DD/MM · Reason · Next f/u DD/MM` with single edit pencil.

## Reminder task creation
- When toggle on: insert into `manual_tasks` with `task_type='availability_followup'`, `due_at = picked datetime`, `entity_type='maid'`, `entity_id=maid.id`, `assigned_to_user_id` = explicit pick (default: last editor → creator → current user).
- Default datetime = `next_followup_date` (auto-computed) at 10:00 IST.
- Toggle defaults **on** for future/notice_period/gaav/unreachable; **off** for available_now/not_interested.

## Implementation steps
1. **New component** `AvailabilityLifecycleDialog.tsx` — single form, zod validation (From + Reason required when state demands), conditional follow-up block.
2. **Replace** the `SectionEditor entity="maid" sectionKey="availability"` card in `MaidProfile.tsx` with a new `AvailabilityCard.tsx` (read-only summary + "Update" button → dialog).
3. **Remove** `availability` from `sectionFieldConfigs.ts` (or mark hidden) so it no longer renders the 5-field grid.
4. **Resolve reason label** in summary card via existing `useEditReasons` hook (filter by category='availability').
5. **Save handler**: single transaction-like flow — `editEngine.updateRecord` for maid fields, then `supabase.from('manual_tasks').insert(...)` if toggle on. Pass one edit_reason for the whole change.
6. **Rename UI label** "Status" → "Roster" in MaidProfile header Select + hero badge (data unchanged).
7. **Keep** existing DB triggers (`validate_maid_availability`, `log_maid_availability_change`) — they already enforce From+Reason and write history. Dialog just prevents the user from ever hitting the error.

## Files touched
- create `src/components/edit/AvailabilityLifecycleDialog.tsx`
- create `src/components/edit/AvailabilityCard.tsx`
- edit `src/pages/MaidProfile.tsx` (swap section, rename Status→Roster)
- edit `src/lib/edit/sectionFieldConfigs.ts` (remove availability section)
- no DB migration needed

## Out of scope
- Auto-flip cron (already deployed Phase 1)
- Bulk availability updates
- Reminder snooze/reschedule UI (existing Tasks page handles this)

Approve to build.
