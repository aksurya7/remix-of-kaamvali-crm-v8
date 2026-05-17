# Phase D.1 — Operational Simulation Pack

Stress-tests the CRM as a real Mumbai maid-agency operations team would use it end-to-end.
Each workflow uses this format:

> **Steps · Expected · Actual · Pain points · Suggested improvements · Severity**

Severity scale: **🔴 Critical** (blocks ops) · **🟠 High** (slows ops) · **🟡 Medium** (annoying) · **🟢 Low** (polish)

Test users (assumes seeded data + DEV_AUTO_LOGIN admin):
- `admin@kaamvali.test` · admin
- `head@kaamvali.test` · manager_head
- `manager@kaamvali.test` · manager
- `caller@kaamvali.test` · caller

Record findings in **QA Center → Issues** (module + severity + repro). Update **Checklist** tab as each workflow completes.

---

## 1. CALLER WORKFLOW — Lead → Contract

**Persona:** Priya (caller). Receives a WhatsApp inquiry from a Bandra family needing a full-time cook.

### Steps
1. Log in as caller → land on Dashboard.
2. Click **Add Client** (or navigate via Clients → New).
3. Fast-entry: name, phone, location = Bandra, lead_source = WhatsApp.
4. Open client → **Requirements** tab → add requirement: service = cook, budget 18–22k, 8 hrs, full_time, need-by = +7 days.
5. From the requirement card click **Find Matches** → opens MaidList pre-filtered by service + area + budget.
6. Apply filters: veg cooking, female, age 25–45, native = MH.
7. Select 3 maids → **Shortlist** → **Share with client** (creates profile_shares).
8. Schedule follow-up task: "Confirm shortlist + arrange trial" → due tomorrow 10 AM.
9. Next day: open Tasks → mark client confirmed → from share row click **Create Contract**.
10. Fill contract: duration 12 mo, fee_type = salary_based, total_fee = 21000, advance = 5000.
11. Save → triggers fire: requirement → matched + Hired stage, client → enrolled, maid → times_hired+1, revenue_entry auto-created when fee_received=true.

### Expected
- ≤25 clicks total from lead to contract.
- All entity links resolved automatically; no manual re-typing of client/maid/requirement IDs.
- Each step updates a single source of truth.

### Actual (to validate — run live)
- ☐ Add Client wizard completes in 4 steps without scroll on 1311px.
- ☐ "Find Matches" carries service/area/budget filters automatically.
- ☐ Shortlist + Share is one action, not two separate dialogs.
- ☐ Follow-up task auto-links to client + requirement.
- ☐ Create Contract dialog pre-fills client_id, maid_id, requirement_id from share.

### Pain points (predicted hotspots)
- 🟠 "Find Matches" may not pre-apply requirement filters → caller re-enters criteria.
- 🟡 Share dialog and Shortlist may live in different menus → extra clicks.
- 🟡 No keyboard shortcut for "next maid" inside Share flow.
- 🟠 Contract dialog requires manual entry of values that exist on the requirement (budget, hours).
- 🟡 No visible breadcrumb back to originating requirement.

### Suggested improvements
- Add **"Continue to Contract"** button on accepted share rows.
- Persist last-used filter set per caller (localStorage) to skip re-entry.
- Add `Ctrl+K` palette: jump-to-client by phone.
- Pre-fill contract `total_fee` from `requirement.budget_max`.
- Inline timeline on client profile showing: lead → req → share → contract.

### Severity rollup
🟠 High — flow works but has duplicate entry friction.

---

## 2. MANAGER WORKFLOW — Pipeline Oversight

**Persona:** Rohan (manager_head). Daily 9:30 AM review.

### Steps
1. Dashboard → check today's new leads, pending shares, overdue tasks.
2. Open **Explorer** → group by caller → review each caller's open pipeline.
3. Open **Contracts** → filter status=active, end_date in next 30 days → check renewals.
4. Open **Replacements** → review open requests.
5. Open **Tasks** → filter overdue + assigned to team.
6. **Import / Export** → export "Active contracts this month" as XLSX.

### Expected
- Single-screen daily standup view.
- Group-by-caller visible without leaving dashboard.
- Bulk reassign tasks from one screen.

### Actual (to validate)
- ☐ Dashboard shows per-caller breakdown.
- ☐ Contracts list supports end_date range filter.
- ☐ Replacements page shows aging (days open).
- ☐ Tasks page allows multi-select reassign.
- ☐ Export job completes <30s for 500 rows and produces signed URL.

### Pain points (predicted)
- 🔴 No "per-caller pipeline" widget on Dashboard → manager opens Explorer manually.
- 🟠 Contracts "expiring soon" filter not a one-click chip.
- 🟠 Replacement aging not shown — only created_at.
- 🟠 Tasks page lacks bulk reassign action.
- 🟡 Export bucket public (tech-debt item) — no signed URLs yet.

### Suggested improvements
- Add **Manager Dashboard** tab: per-caller open leads / shares / overdue tasks.
- Pre-built chips on Contracts: "Expiring 7d / 30d", "Unpaid", "Trial ending".
- Add `days_open` virtual column on Replacements list.
- Add bulk-reassign on Tasks (selection mode).
- Lock down exports bucket + switch to signed URLs.

### Severity rollup
🔴 Critical — manager has no consolidated oversight screen.

---

## 3. REPLACEMENT FLOW

**Persona:** Priya (caller) escalates a client complaint 18 days after contract start.

### Steps
1. Open client → Contracts tab → active contract.
2. Click **Request Replacement** → reason = "performance", priority = high.
3. New `replacement_requests` row created, status=open, timeline event logged.
4. Open Replacements page → assign new maid via MatchEngine.
5. Mark new_maid_id on the request → status=resolved.
6. Verify: old contract maid_id swapped or new contract spawned (per policy).
7. Verify: `contracts.replacements_used` increments.
8. Verify: revenue adjustment entry created if replacement fee applies.
9. Verify: activity_logs row written for the swap.

### Expected
- Single source of truth — replacement row links contract + client + old_maid + new_maid + requirement.
- Triggers fire on status change to update counters.
- Audit trail visible on both client and maid profiles.

### Actual (to validate)
- ☐ `replacement_requests` row links to contract_id, current_maid_id, new_maid_id, requirement_id.
- ☐ `contracts.replacements_used` increments on resolve.
- ☐ activity_logs entry created with related_entity_type=replacement.
- ☐ Revenue adjustment row appears if applicable.
- ☐ Old maid status set to "available" automatically (or per business rule).

### Pain points (predicted)
- 🟠 No automatic increment of `replacements_used` — manual update risk.
- 🟠 Revenue adjustment may need to be created manually.
- 🟡 Old maid status not auto-released → shows as "hired" while idle.
- 🟡 No comparison view (old vs new maid) inside the replacement screen.

### Suggested improvements
- DB trigger: on `replacement_requests.status='resolved'` → increment counter + free old maid.
- Inline "Replacement reason analytics" on maid profile (helps identify weak maids).
- Auto-revenue: configurable replacement fee setting per company_settings.

### Severity rollup
🟠 High — flow exists but lacks automation; data integrity at risk.

---

## 4. EXPORT WORKFLOW

### Steps (3 personas)
- **Manager:** Maids → apply filter (Bandra + cook + active) → Export → choose profile "Sharing - basic" → wait for job.
- **Admin:** Revenue → date range = this month → Export "Financial - full".
- **Caller:** Tries to access /import-export → expects denial.

### Expected
- Caller redirected with toast "Access denied".
- Manager export = job appears in ExportJobsHistory, file URL signed + expires.
- Admin financial export includes PII (no mask); manager profile masks phone.

### Actual (to validate)
- ☐ RoleGuard blocks caller on /import-export route.
- ☐ Manager profile excludes financial fields from export.
- ☐ Admin profile includes all fields.
- ☐ Export job processes async (process-export edge function) within 30s for 500 rows.
- ☐ File URL is signed, not public.

### Pain points (predicted)
- 🔴 Exports bucket is currently public (tech-debt) → URL leak risk.
- 🟠 No row-level masking based on export profile; full row dumped.
- 🟠 No progress UI during async export.
- 🟡 No cancel-job action on stuck exports.

### Suggested improvements
- Switch exports bucket to private + signed URLs (15 min TTL).
- Per-profile column masking (e.g. mask last 4 digits of phone for managers).
- Progress polling + Cancel button on ExportJobsHistory rows.

### Severity rollup
🔴 Critical — public bucket = compliance risk.

---

## 5. TASK + FOLLOW-UP FLOW

### Steps
1. Caller creates manual task: "Call back tomorrow" with reminder 9 AM.
2. Reminder cron (send-reminders edge function) fires → reminder_logs row + notification bell.
3. Caller marks task done → activity_logs entry.
4. Manager reassigns an overdue task from caller A to caller B.
5. Verify trigger `enforce_task_assignment_rules` permits/denies correctly.

### Expected
- Manager → caller assignment allowed.
- Caller → another caller assignment denied with toast.
- Overdue tasks visually distinct (red badge).
- Bell shows unread reminder count.

### Actual (to validate)
- ☐ Reminder fires within 1 minute of `reminder_at`.
- ☐ Overdue tasks render with destructive variant badge.
- ☐ Assignment trigger enforces role rules end-to-end.
- ☐ TaskNotificationBell updates without page refresh (realtime).

### Pain points (predicted)
- 🟠 No realtime subscription on tasks → bell stale until refresh.
- 🟠 No "snooze" action on reminders.
- 🟡 No recurring task support.
- 🟡 No calendar view default; user must toggle.

### Suggested improvements
- Realtime subscribe to `manual_tasks` for current user.
- Add Snooze (15m / 1h / tomorrow) on bell items.
- Add `recurrence` jsonb on manual_tasks + cron expansion.

### Severity rollup
🟠 High — core function works but realtime + snooze missing.

---

## 6. PERFORMANCE OBSERVATIONS

Use **QA Center → Performance tab** to capture live numbers. Targets:

| Screen / query              | Target (ms) | Action if exceeded                              |
|-----------------------------|-------------|-------------------------------------------------|
| MaidList first 50           | < 300       | Add index on (status, work_area, services)      |
| Dashboard aggregates        | < 500       | Materialized view / RPC for counts              |
| Contract list (100)         | < 400       | Index on (status, end_date)                     |
| Filter (active maids)       | < 250       | Verify partial index `WHERE status='active'`    |
| Export 500 rows             | < 30000     | Stream rows; avoid loading full result in memory|
| Match engine                | < 1500      | Cap candidate pool to 200 before soft-scoring   |

Known suspects:
- 🟠 MaidList re-renders entire grid on filter change (no virtualization).
- 🟠 Dashboard fires 9+ count queries serially in some paths.
- 🟡 Explorer chart view rebuilds aggregation client-side.

---

## 7. UX FRICTION REPORT — Cross-cutting

### 🔴 Critical blockers
- No manager-oversight dashboard view.
- Public exports bucket.
- Replacement counters not auto-incrementing.

### 🟠 Annoying UX
- Filters not persisted across navigation.
- Contract dialog re-asks values that exist on requirement.
- Tasks bell not realtime.
- Replacement page lacks aging.

### 🟡 Duplicate actions
- Shortlist + Share split across two dialogs.
- Manual revenue entry for replacement fees.
- Re-typing budget/hours from requirement → contract.

### Missing shortcuts
- No global `Ctrl+K` command palette.
- No keyboard nav in MaidList shortlist flow.
- No "Continue to Contract" CTA on accepted shares.

### Mobile issues (to verify at 375×812)
- ☐ MaidList filter sheet usable.
- ☐ Add Client wizard does not horizontal-scroll.
- ☐ Contract dialog fits viewport.
- ☐ Bottom nav doesn't obscure primary CTA on Tasks page.

### Role confusion
- Caller can technically see Admin sidebar group (Reminders/Logs/Trash) — verify each is read-only or role-gated.
- Manager vs Manager_Head distinction unclear in UI — no visible role chip on profile menu.

---

## 8. EXECUTION GUIDE

For each workflow above:
1. Run end-to-end with the listed persona.
2. Tick the ☐ items in **Actual** when verified.
3. Log every deviation in **QA Center → Issues** (module = workflow name, severity from above).
4. Update **QA Center → Checklist** section status.

Exit criteria for Phase D.1:
- All 🔴 Critical items resolved or have a tracked owner.
- All 🟠 High items have a dated decision (fix now / fix later / accept).
- All workflows have at least one full end-to-end pass recorded.
- No regressions on MaidList for one full working day.

---

_Last updated: Phase D.1 kickoff. Owner: stabilization team. Pair with `PHASE_D1_SYSTEM_TEST_CHECKLIST.md`._
