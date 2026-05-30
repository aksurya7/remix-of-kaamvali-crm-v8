# Kaamvali CRM — Dashboard Audit & Redesign Brief

> **Purpose:** Single source of truth describing every service/module the dashboard touches today, every metric currently rendered, and the gaps to close in a redesign aimed at operational productivity.

---

## 1. Services & Modules Consumed by Dashboard

The dashboard page (`src/pages/Dashboard.tsx`) is a read-only aggregator. It joins data from the following backend tables and frontend modules.

### 1.1 Database tables queried (via `supabase.from(...)`)
| # | Table | Purpose in dashboard |
|---|-------|----------------------|
| 1 | `maids` | Total / active maids, service mix, location distribution, assignment status |
| 2 | `clients` | Total / active clients, pipeline counts, new-client trend, follow-up tasks |
| 3 | `client_requirements` | Pipeline stage breakdown, service demand, location demand, hired/lost counts |
| 4 | `contracts` | Total revenue, range revenue, active contracts, renewals due, pending payments |
| 5 | `contract_payments` | Total collected (sum of amounts) → pending = revenue − collected |
| 6 | `profile_shares` | Hired / rejected counts, share-pending follow-ups (>1 day old) |
| 7 | `pipeline_stages` | Dynamic stage labels for the pipeline distribution chart |
| 8 | `replacement_requests` | Open replacement count (status in `open`, `searching`) |

### 1.2 Frontend modules / hooks used
| Module | Role |
|--------|------|
| `AppLayout` | Page chrome (sidebar + header) |
| `DashboardFilters` (+ `buildDashboardFilterState`) | Date range, location, service multi-select |
| `useServiceCategories` | Service `key → label` map, for chart labels and click-through |
| `OverviewTab`, `ClientTab`, `MaidTab`, `InsightsTab` | Tab content split |
| `StatCard` | Reusable KPI tile (icon + label + value, optional `explorerLink` for drill-down) |
| `exportAllToExcel` (`@/lib/exportUtils`) | "Export" button on the page header |
| `logActivity` (`@/lib/activityLogger`) | Audit log for export action |
| `recharts` (`BarChart`, `Bar`, `XAxis`, `YAxis`, `Tooltip`, `Cell`) | All charts |
| `date-fns` (`subDays`, `isWithinInterval`, `startOfDay`, `endOfDay`, `differenceInDays`) | Filter math + task derivations |

### 1.3 Drill-through targets
Every clickable card or bar links into the Explorer / Tasks / Replacements pages:
- `/explorer?tab=clients` / `?tab=maids` / `?tab=requirements` / `?tab=contracts`
- `?pipeline=Hired|Lost|fresh`
- `?service=<key>` / `?location=<name>`
- `/tasks`, `/replacements`

---

## 2. What the Dashboard Currently Shows

The page has 4 tabs. All tabs respect the global filter bar (date range + location + services).

### 2.1 Tab — Overview
Three rows of StatCards. No charts.

**Row A (operational, 6 tiles)**
1. Total Clients
2. Active Clients (`status = open`)
3. Total Maids
4. Active Maids (`status = active`)
5. Pending Tasks (derived — see §3)
6. Open Replacements

**Row B (financial, 4 tiles)**
7. Total Revenue (`sum(contracts.total_fee)`)
8. Range Revenue (filtered by date range)
9. Collected (`sum(contract_payments.amount)`)
10. Pending (`revenue − collected`, floored at 0)

**Row C (funnel, 3 tiles)**
11. Total Hired (profile_shares.status = hired)
12. Total Rejected (profile_shares.status = rejected)
13. Total Lost (requirements pipeline_stage = lost)

### 2.2 Tab — Clients
- StatCards: New Clients (in range), In Pipeline, Hired, Lost.
- Bar chart: **Pipeline Stage Distribution** — each bar = count of requirements in that stage; clicking a bar drills to `/explorer?tab=requirements&pipeline=<stage>`.

### 2.3 Tab — Maids
- StatCards: Total / Active / Assigned (has active contract) / Available (active − assigned).
- Bar chart: **Maid Service Distribution** (services array → counts).
- Horizontal bar chart: **Maid Location Distribution** (top 10 work_area splits).

### 2.4 Tab — Insights
- Bar chart: **Most Demanded Services** (requirements grouped by service_type).
- Horizontal bar chart: **Most Demanded Locations** (top 10 requirement locations).

### 2.5 Filter bar
- Date range (default last 30 days), free-text location, multi-select services. Applied client-side after a single bulk fetch.

### 2.6 Page header
- Title "Dashboard"
- Export button → dumps all maids + clients to Excel and logs the action.

---

## 3. Derived Metrics (computed in the page, not in the DB)

| Metric | Logic |
|--------|-------|
| **Pending Tasks** | sum of: clients idle ≥2 days & not lost/closed + shares pending ≥1 day + contracts with end_date within −3..+7 days (renewals) + contracts with outstanding payment |
| **Assigned Maids** | maids whose id appears in `contracts where status='active'` |
| **Available Maids** | active maids − assigned maids |
| **Pipeline distribution** | requirements grouped by `pipeline_stage`, falling back to `Fresh` |
| **Service / Location demand** | grouped counts off `client_requirements` |

---

## 4. Gaps & Productivity Opportunities

These are the holes the redesigned dashboard should fill. Each is a candidate widget/section.

### 4.1 Missing operational signals
- **Today's plan** — tasks due today, overdue tasks, scheduled demos (no widget today).
- **My queue vs Team queue** — currently no per-user / per-caller split (`assigned_to` exists on clients, `assigned_to_user_id` on `manual_tasks`).
- **Hot leads** — `clients.lead_heat`, `lead_score`, `ready_to_pay` are unused on the dashboard.
- **Stale leads** — clients with no `last_activity_at` movement in N days (only feeds the Pending Tasks total).
- **Share funnel** — shared → viewed → shortlisted → hired conversion (we have `profile_shares.views_count`, `status`).
- **Replacement health** — open vs closed, average TAT, replacements used vs allowed per contract.
- **Renewal pipeline** — contracts expiring in next 7 / 15 / 30 days as a real widget (currently only inside the Pending Tasks total).
- **Payments aging** — buckets 0–7 / 8–30 / 30+ days overdue rather than a single "Pending" tile.

### 4.2 Missing analytics
- **Trends over time** — new clients / new maids / hires / revenue per day or week (no time-series chart anywhere).
- **Service × Location heatmap** — supply vs demand mismatch.
- **Caller / Manager performance** — registrations, conversions, revenue per user.
- **Lead-source ROI** — leads → hires by source (table has `lead_source`, `acquisition_cost`).
- **Budget vs salary gap** — average budget_max vs maid salary_expectation per service.
- **Match-engine health** — requirements with 0 matches, average suggested-match count.

### 4.3 UX / layout issues
- All KPIs stacked as flat StatCards — no visual hierarchy, no deltas vs previous period.
- No sparkline / trend arrow on any KPI.
- Filters affect everything but there is no chip summary; users can't tell at a glance which filter is on.
- Charts are isolated per tab; no cross-filtering, no shared legend.
- Export = dump-all only, no "export current view".
- No empty/loading states beyond a single spinner; no skeletons.
- Dark theme tokens are respected but accent colors are hard-coded in chart `COLORS` arrays — should move to `hsl(var(--chart-N))`.

### 4.4 Data already in DB but not surfaced
| Source | Untapped field | Suggested use |
|--------|----------------|---------------|
| `clients` | `lead_score`, `lead_heat`, `lead_type`, `ready_to_pay`, `enrolled_status` | Hot-leads queue, conversion funnel |
| `client_requirements` | `urgency`, `need_by_date`, `lead_heat`, `pipeline_reason` | Urgent-requirements widget |
| `maids` | `availability_state`, `available_from`, `joining_urgency`, `next_followup_date` | Availability calendar, follow-up queue |
| `manual_tasks` | full row | Real "Today" widget instead of a single counter |
| `maid_profile_shares` | `views_count`, `last_viewed_at`, `expires_at` | Share engagement widget |
| `activity_logs` | `action_type`, `user_name` | Live activity feed |
| `message_logs` | volume per day | Outreach health |
| `import_logs`, `export_jobs` | rows_success/failed | Data-ops mini panel for admins |

---

## 5. Redesign Direction (proposal — for the next step)

Suggested information architecture for the new dashboard, to be refined with the user:

```text
┌─ Header: Filter chips + period selector + Export current view ──────────┐
│                                                                          │
│ ROW 1 — "Today" command strip                                            │
│   [Tasks due today]  [Overdue]  [Hot leads]  [Renewals 7d]  [Unpaid]    │
│                                                                          │
│ ROW 2 — KPI grid with deltas vs previous period + sparklines             │
│   Clients · Maids · Hires · Revenue · Collection % · Avg TAT             │
│                                                                          │
│ ROW 3 — Two-column                                                       │
│   Left:  Pipeline funnel (Fresh → Demo → Hired) with conversion %       │
│   Right: Share funnel (Shared → Viewed → Shortlisted → Hired)           │
│                                                                          │
│ ROW 4 — Two-column                                                       │
│   Left:  Service demand vs supply (grouped bars)                        │
│   Right: Location demand vs supply (grouped bars)                       │
│                                                                          │
│ ROW 5 — Trends (line chart, switchable metric)                          │
│                                                                          │
│ ROW 6 — Operations panels                                                │
│   Renewals timeline · Payments aging · Replacements health              │
│                                                                          │
│ ROW 7 — Team performance table (admin/manager only)                     │
│                                                                          │
│ ROW 8 — Live activity feed (compact)                                    │
└──────────────────────────────────────────────────────────────────────────┘
```

Design principles for the redesign:
1. **Action first** — every widget links to the exact filtered Explorer / Tasks view.
2. **Deltas & sparklines** on every KPI; "vs previous period" comparison.
3. **Role-aware** — caller sees own queue; manager sees team; admin sees finance.
4. **Cross-filter** — clicking a service bar filters the location chart on the same tab.
5. **Semantic tokens only** — move chart palette to CSS variables (`--chart-1..6`).
6. **High density, low scroll** — match the existing CRM "dense" style memory.

---

## 6. Open Questions for the Redesign

1. Which row(s) above are highest priority for v1? (Today strip + KPI deltas + funnels?)
2. Should the dashboard become role-scoped by default, or keep a global view with a "My view" toggle?
3. Trend granularity — daily, weekly, or selectable?
4. Do we want a sticky filter bar + sticky "Today" strip on scroll?
5. Should Export become per-widget ("export this chart's data") instead of dump-all?
