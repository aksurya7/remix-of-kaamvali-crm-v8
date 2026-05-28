
# Plan — Profile Clarity Fix + Registration Field Inventory + Profile Redesign Direction

This is a **discussion plan**. No code yet. Approve / tweak, then I build.

---

## Part 1 — Current Maid Profile problems (what you're seeing)

1. **Unclear / busy** — Hero + status badges row + completion bar + tab strip + 8/4 grid all stack before content. Eye doesn't know where to land.
2. **History button at top, panel at bottom** — confusing because the click target is 1000px away from the result. Either should sit next to each other, or History should be a tab/drawer.
3. **Not all skills showing** — `SkillGroups` only lists categories where `all.length > 0`. For services where the maid has no skills picked, the section is hidden entirely. Also Skills currently live inside the **Skills & Docs** tab — so on the Overview tab they look "missing".
4. **Tab content opens far below** — because the action bar + status row + completion bar + tab strip eat ~280px before the first tab pixel.

---

## Part 2 — Design suggestions (Maid + Client profile)

I recommend **one shared profile shell** for Maid and Client. Same structure, only the fields/tabs change.

### Layout (target)

```text
┌────────────────────────────────────────────────────────────────┐
│  STICKY TOP BAR  (always visible while scrolling)              │
│  ← Back │ Avatar + Name + ID │ Status pill │ ⋯ actions menu    │
└────────────────────────────────────────────────────────────────┘

┌──────────── HERO (compact, 1 row) ─────────────────────────────┐
│  Photo │ Name + ID + completion% │ Key chips (service / loc /  │
│        │                         │  salary / availability)     │
└────────────────────────────────────────────────────────────────┘

┌─── TABS (sticky just below hero) ──────────────────────────────┐
│  Overview │ Work │ Skills │ Docs │ Contacts │ Activity │ History│
└────────────────────────────────────────────────────────────────┘

┌─────────── LEFT 8 cols ─────────┐  ┌──── RIGHT RAIL 4 cols ───┐
│  Active tab content              │  │  Availability widget     │
│  (dense 2-col KV grid)           │  │  Quick contacts          │
│                                  │  │  Performance counters    │
│                                  │  │  Quick actions (Call/WA) │
└──────────────────────────────────┘  └──────────────────────────┘
```

### Concrete fixes for the 4 problems

1. **Collapse top chrome** → merge "back row + status row + completion bar" into the hero card. One block, ~160px tall instead of 280px.
2. **Move History into the tab strip** as the last tab (not a separate toggle). The "History" button at the top becomes a small clock icon next to status (jumps to the History tab).
3. **Skills tab redesign** — show **all primary services as section headers even if empty**, with a "no skills recorded yet — click to add" empty state. Also show partner skills inline (couple), and show full skill checklist (checked + unchecked) so user knows what's available.
4. **Default tab = Overview**, content begins ~60px below tab strip. Tab strip becomes `sticky top-0` so switching tabs feels instant.

### Visual language
- Keep current orange primary + dark theme.
- Hero: gradient card (same as today) but **half the vertical padding**.
- KV grid: 2-col on desktop, label muted-foreground 11px, value 13px foreground, divider between rows. Editable values get hover pencil (already built).
- Right rail cards: thin 1px border, no shadow, 12px padding. Compact.

### Sticky bar suggestion (recommended)
When the user scrolls past the hero, the top bar collapses to: avatar (24px) + name + status + WhatsApp/Call buttons. Keeps context without taking room.

### Public share page
Use the **same shell**, fewer tabs: **Overview / Skills / Docs only**. No edit, no history, no contacts. Same hero so brand stays consistent.

---

## Part 3 — Full Registration Field Inventory (so we know what to design for)

### 🧹 MAID registration (5 steps)

**Step 1 — Identity**
- Worker type (single / couple)
- Full name, Phone, Aadhaar number (with realtime dup check)
- (Couple → partner name, partner phone, partner aadhaar)

**Step 2 — Service & Salary**
- Services needed (multi) + primary service
- Per-service skills (custom add allowed)
- Cook only: diet type, cuisines, signature dishes
- Work type (FT / PT / Live-In), Work hours, Start/End time
- Salary min, Salary max
- Current location, Main work area(s)
- Lead source + detail

**Step 3 — Availability**
- Available now (toggle), Available from (date)
- Joining urgency (immediate / this week / month / flexible)
- Already working (toggle), Current salary
- Salary negotiable (toggle)

**Step 4 — More Details**
- Alt phone, Email
- DOB + Age, Religion, Community, Native place
- Marital status (+ anniversary / divorce notes)
- Caller notes
- Structured address (collapsible): country, state, city, area, pincode, line1/2

**Step 5 — Documents**
- Languages + proficiency (Basic / Conversational / Fluent)
- Pet friendly + pet types handled
- Photo
- Aadhaar front, Aadhaar back, ID photo
- Extra documents (many)
- (Couple → partner aadhaar front/back, partner photo)
- Experience years + experience notes

### 👤 CLIENT registration (4 steps)

**Step 1 — Basic Info**
- Client name, Phone (+ dial code, with dup check)

**Step 2 — Requirements** (one client → many requirements)
- Service type, Location, Budget min/max
- Hours needed, Work type, Start/End time
- Family members, House type, BHK, Hiring timeline
- Has pets + pet types/counts, Baby age
- Per-service skills required, Cook details
- Duration value/unit, Need-by date, Lead heat
- Notes

**Step 3 — Lead Qualification**
- Lead type (legit / not legit / unknown)
- Lead source + detail
- Ready to pay (yes / no / maybe / not asked)
- Expected fees, Lead score (0–10), Score note
- Additional notes

**Step 4 — Special Dates**
- Date of birth, Marriage anniversary
- Custom special dates list (label + date + repeat)

### How this maps to profile tabs

| Tab | Maid fields | Client fields |
|---|---|---|
| **Overview** | Identity + Address + Lead + Ops summary | Basic + Lead Qualification + Pipeline state |
| **Work** | Services, salary, hours, work type, areas, availability | (uses Requirements tab instead) |
| **Requirements** | — | All requirements (cards), add new |
| **Skills** | Per-service skill checklists + cook details + languages + pets | (uses Requirements skill chips) |
| **Docs** | Photo, Aadhaar, extras | Contract / payment docs |
| **Contacts** | Emergency contacts | Family contacts |
| **Activity** | Assignments, share pipeline, replacements, revenue | Requirement pipeline, share history, contracts |
| **History** | Change logs | Change logs |

---

## Open questions (please answer)

1. **History placement** — make it the last **tab** (recommended), or a **drawer** that slides from the right? 
2. **Sticky condensed top bar** on scroll — yes / no?
3. **Skills tab** — show **all primary services with empty states** even if no skills entered yet — agree?
4. **Same shell for Public share** with only Overview / Skills / Docs — agree?
5. Anything in the field inventory you want **removed from Overview** (to keep it scannable) and pushed to its own tab?

Reply with answers or "go with defaults" and I'll implement.
