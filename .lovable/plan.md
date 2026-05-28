# Admin Settings — Cleanup Plan

## Problem (from screenshot)
- 16 tabs in one horizontal row wrap onto 2 lines → messy, no hierarchy
- No grouping: branding, data, forms, users, pipeline, docs all jumbled together
- Hard to find anything; tab icons inconsistent (emoji + lucide mixed)

## Current 16 tabs
Branding · Sharing · Options · Suggestions · PDF Template · Knowledge Base · WhatsApp · Docs · Users · Global Modules · Pipeline · Reasons · Form Pack · Export Fields · Role Permissions

## Proposed structure — 2-column layout

Left: vertical **sidebar nav grouped into 5 sections** (collapsible).
Right: settings panel for selected item. Single H1 + breadcrumb (`Admin Settings › Group › Item`).

```
┌─ Admin Settings ──────────────────────────────────────────┐
│                                              [Export All] │
├──────────────────┬────────────────────────────────────────┤
│ COMPANY          │                                        │
│  • Branding      │   <selected panel renders here>        │
│  • Sharing       │                                        │
│  • WhatsApp      │                                        │
│                  │                                        │
│ DATA & FIELDS    │                                        │
│  • Options       │                                        │
│  • Suggestions   │                                        │
│  • Global Modules│                                        │
│  • Form Pack     │                                        │
│  • Reasons       │                                        │
│                  │                                        │
│ WORKFLOW         │                                        │
│  • Pipeline      │                                        │
│  • PDF Template  │                                        │
│  • Export Fields │                                        │
│                  │                                        │
│ ACCESS           │                                        │
│  • Users         │                                        │
│  • Role Perms    │                                        │
│                  │                                        │
│ HELP             │                                        │
│  • Knowledge Base│                                        │
│  • Docs          │                                        │
└──────────────────┴────────────────────────────────────────┘
```

### Why this works
- 5 short groups instead of 16 flat tabs → scannable in <2 sec
- Logical grouping matches mental model (set up brand → configure data → workflow → users → help)
- Sidebar stays visible while scrolling long panels (Branding, Form Pack etc.)
- Consistent lucide icons only, no emoji
- URL hash `#branding` / `#options` so deep-links + browser back still work
- Active item highlighted with orange left border (matches existing primary)
- Mobile (<768px): sidebar becomes a `<Select>` dropdown at top

### Pending suggestions badge
Suggestions item shows a small destructive dot when there are pending items (same logic already in OptionsManager).

## Technical notes
- Refactor `src/pages/AdminSettings.tsx`:
  - Replace `<Tabs>` with a sidebar nav + a switch on selected key
  - Keep all existing `<TabsContent>` bodies as-is, just move them under a key→component map
  - Persist selection in URL hash via `useLocation`/`navigate`
- No DB changes, no logic changes — pure structural/visual refactor
- All existing components (`OptionsManager`, `SuggestionsManager`, etc.) untouched

## Out of scope (ask later if you want)
- Redesigning the inside of each panel (e.g., Options page itself is dense — can be a separate pass)
- Search box across all settings
- Splitting "Reasons" sub-tabs (lost / hold / pipeline) into sub-nav

## Files to change
- `src/pages/AdminSettings.tsx` (only file)

Approve and I'll implement.
