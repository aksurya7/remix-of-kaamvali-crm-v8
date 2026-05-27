# Plan — Horizontal Profile Layout (Maid + Client + Public)

## Problem
Current profile is a long vertical stack: hero → personal → work → address → ops → skills → contacts → availability → history. Too much scrolling. Sections feel disconnected.

## Goal
A **compact, horizontal, dashboard-style** profile that fits most key info above the fold, matching the visual language already in the hero (orange accents, soft cards, chip badges, pill toggles).

---

## Target Layout

```text
┌──────────────────────────────────────────────────────────────────┐
│  HERO (full width, unchanged)                                    │
│  Avatar │ Name + ID + Status │ Services │ Loc/Salary/Hours/Exp   │
│  Profile completion bar                                          │
└──────────────────────────────────────────────────────────────────┘

┌─────────── LEFT (8 cols) ────────────┐  ┌──── RIGHT (4 cols) ───┐
│  Tabs: Overview │ Skills │ Work │    │  │  Availability Card    │
│        Contacts │ Documents │ Notes  │  │  (current state +     │
│  ───────────────────────────────     │  │   next follow-up)     │
│                                       │  ├───────────────────────┤
│  [Active tab content in 2-col grid]  │  │  Quick Contacts       │
│   - KV pairs in dense grid           │  │  (primary + relatives)│
│   - Skills in chip clusters          │  │  📞 WhatsApp buttons  │
│                                       │  ├───────────────────────┤
│                                       │  │  Assignments (mini)   │
└───────────────────────────────────────┘  └───────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│  CHANGE HISTORY (collapsible, paginated, at bottom)              │
└──────────────────────────────────────────────────────────────────┘
```

### Why tabs (not all expanded)
Current "show everything" approach is why it's vertical. Tabs collapse 6+ sections into one viewport. Default tab = **Overview** (Personal + Work + Address KV grid). Power users still get everything one click away.

### Skills tab — horizontal
Instead of one service per row, render service skill groups side-by-side in a **responsive 2-col grid** on desktop. Each service = compact card with checked items only (uncheck hidden by default, "show all" toggle).

---

## Suggestions (recommended)

1. **Sticky hero on scroll** — when user scrolls past the hero, collapse it into a slim sticky bar (avatar + name + status + quick actions). Keeps context without bloat.
2. **Right rail = "operational" widgets** — Availability, Contacts, Assignments. These are the things callers actually act on; keep them always visible.
3. **Inline edit preserved** — all click-to-edit behavior from EDIT.1/1A keeps working; only layout changes.
4. **Public share = same shell, fewer tabs** — Overview + Skills + Documents only. No Contacts/Notes/History. No inline edit. Same hero, same right-rail (just Availability, no internal contacts).
5. **Responsive** — tabs stay; right rail drops below main on `<lg` screens.

---

## Scope of Changes (technical)

| File | Change |
|---|---|
| `src/pages/MaidProfile.tsx` | Wrap content in 8/4 grid + Tabs shell; move ChangeLogPanel to bottom collapsible |
| `src/pages/ClientProfile.tsx` | Same shell (tabs vary: Overview / Requirements / Contacts / History) |
| `src/pages/PublicMaidProfile.tsx` + `PublicShareProfile.tsx` | Same hero + tabs (Overview / Skills / Documents) |
| `src/components/profile/DynamicProfile.tsx` | Add `layout="tabs"` mode + grouping by section_key |
| New: `src/components/profile/ProfileTabsShell.tsx` | Reusable tabs + right-rail layout |
| New: `src/components/profile/StickyHeroBar.tsx` | Collapsed scroll header |
| `src/components/profile/SkillGroups.tsx` | Add `compact` variant (2-col, hide unchecked by default) |

No DB changes. No backend changes. No edit-engine changes.

---

## Open Questions (quick)

1. **Tabs vs Accordion** — I recommend tabs (cleaner, faster). OK?
2. **Sticky hero on scroll** — yes/no?
3. **Default tab** — Overview (Personal + Work + Address)?
4. **Public link tabs** — Overview / Skills / Documents only?

Reply with answers (or "go with defaults") and I'll execute.
