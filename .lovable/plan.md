

# Updated Plan — Add Comprehensive Dashboard

## What's New

A data-rich overview dashboard as the home page (`/`) showing key metrics about the maid database at a glance.

---

## Dashboard Layout

```text
┌─────────────────────────────────────────────────┐
│  DASHBOARD HEADER — "Maid Service CRM"          │
├────────┬────────┬────────┬────────┬──────────────┤
│ Total  │ Active │ Inact- │ New    │ Avg CAC      │
│ Maids  │ Maids  │ ive    │ This   │              │
│  342   │  289   │  53    │ Month  │  ₹120        │
│        │        │        │   24   │              │
├────────┴────────┴────────┴────────┴──────────────┤
│                                                   │
│  BY SERVICE TYPE (bar/pie chart)                  │
│  Cook: 98 | House Maid: 120 | Babysitter: 45 ... │
│                                                   │
├──────────────────────┬────────────────────────────┤
│  BY WORK TYPE        │  BY HOURS                  │
│  Full-time: 180      │  8 hrs: 90                 │
│  Part-time: 112      │  10 hrs: 75                │
│  Live-in: 50         │  12 hrs: 60                │
│                      │  24 hrs: 50                │
├──────────────────────┴────────────────────────────┤
│  TOP LOCATIONS (horizontal bar)                   │
│  Andheri: 45 | Thane: 38 | Dindoshi: 30 | ...    │
├───────────────────────────────────────────────────┤
│  TOP PERFORMING MAIDS        │  RECENT ACTIVITY   │
│  (by hire/response rate)     │  Latest 5 entries  │
├──────────────────────────────┴────────────────────┤
│  LEAD SOURCE BREAKDOWN (pie chart)                │
│  WhatsApp Ad: 60% | Referral: 25% | Walk-in: 15% │
└───────────────────────────────────────────────────┘
```

## Dashboard Widgets (6 sections)

1. **Summary Cards** — Total maids, Active, Inactive, New this month, Avg CAC
2. **By Service Type** — Pie/donut chart: Cook, House Maid, Babysitter, Nanny, Elder Care, Patient Care, Japa Maid, Housekeeping
3. **By Work Type & Hours** — Two side-by-side cards: Full-time/Part-time/Live-in counts + hours breakdown (8/10/12/24)
4. **By Location** — Horizontal bar chart of top 10 areas
5. **Top Performing Maids** — Table of maids with highest response/hire rates + Recent registrations list
6. **Lead Sources & CAC** — Pie chart of acquisition channels with cost per maid

## Technical Approach

- **New file**: `src/pages/Dashboard.tsx` — main dashboard page
- **New file**: `src/components/dashboard/StatCard.tsx` — reusable metric card
- **New file**: `src/components/dashboard/ServiceChart.tsx` — service type chart
- **New file**: `src/components/dashboard/LocationChart.tsx` — location bar chart
- **New file**: `src/components/dashboard/LeadSourceChart.tsx` — lead source pie chart
- **New file**: `src/components/dashboard/TopMaidsTable.tsx` — performance table
- **New file**: `src/components/dashboard/RecentActivity.tsx` — latest entries
- Uses Recharts (already available via chart.tsx)
- MVP starts with mock data, switches to Supabase queries when connected
- Route `/` renders Dashboard instead of placeholder

## Implementation Order (Full Build)

1. Multi-step registration form (5 steps) with all fields
2. Dashboard with all 6 widget sections
3. Maid listing + search/filter
4. Client requirements module
5. Match engine with scoring
6. Admin settings panel
7. Connect Supabase

