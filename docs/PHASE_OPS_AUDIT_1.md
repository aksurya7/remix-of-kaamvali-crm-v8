# PHASE OPS.AUDIT.1 — Contracts + Maid Sharing Workflow Audit

**Status:** Documentation only. No code changes performed.
**Scope:** Contracts system, Replacements system, Maid profile sharing system.
**Goal:** Produce a complete, engineering-grade snapshot of *what is actually implemented today* — so the next phase can redesign workflows on a known baseline rather than guesses.

---

## 0. Reading Guide

For each subsystem this report covers:

1. Surface (UI entry points)
2. Service / mutation path
3. Database fields (source of truth)
4. State machine
5. Side effects (triggers + app-level)
6. Cross-system linkage
7. Risks / inconsistencies / business-logic gaps

Notation:
- `DB↑` = handled by Postgres trigger / function (server-side).
- `APP↑` = handled in client code (browser).
- `MIXED` = both layers touch it (a known smell).

---

# PART A — CONTRACT SYSTEM

## A.1 Surface map (UI entry points)

| Entry point | File | Action |
|---|---|---|
| Contracts page list | `src/pages/Contracts.tsx` | List, filter, PDF export, view link, auto-complete expired |
| Client profile → Contracts tab | `src/components/shared/ContractsList.tsx` | List per-client, renew, cancel, complete |
| Client profile → "Create Contract" CTA | `src/components/shared/CreateContractDialog.tsx` | Manual contract creation |
| Share Pipeline → "Hired → new_contract" | `src/components/shared/SharePipelineView.tsx` | Auto-opens `CreateContractDialog` |
| Contract trigger picker (legacy) | `src/components/shared/ContractTriggerPicker.tsx` | Alt entry to creation |
| Renew button on row | `src/components/shared/RenewContractDialog.tsx` | Extend OR replace-maid renewal |
| Contract timeline | `src/components/shared/ContractTimeline.tsx` | Read-only history view |
| Payments tab | `src/components/shared/ContractPayments.tsx` | Per-contract payment ledger |

All creation paths funnel through **`src/lib/contractService.ts → createContract()`**. This is the only sanctioned write path. (Direct `supabase.from("contracts").insert(...)` was eliminated in Phase C.)

## A.2 Database fields — source of truth

Table: `contracts`

| Field | Purpose | Notes / risk |
|---|---|---|
| `id`, `client_id`, `maid_id`, `requirement_id` | Identity + links | No FK constraints in DB (per schema dump). Orphan risk on hard-delete of parents. |
| `share_id` | Optional link to originating `profile_shares` row | Only populated when contract came from Share Pipeline |
| `renewal_of` | Self-link to predecessor contract | Used for renewal chains |
| `status` | `draft | active | completed | cancelled | replaced` | DB has no enum; values enforced only in TS (`ContractStatus`) |
| `template_type` | `standard | custom | trial` (UI offers extra keys) | Defaults to `'custom'` — but Contracts page filter offers `standard / custom / trial`, while `CONTRACT_TEMPLATES` may carry others. Mismatch risk. |
| `start_date`, `end_date` | Active window | `end_date` is **client-computed** in dialogs (months or custom-days); DB does not recompute. |
| `contract_duration_months`, `custom_duration` | Duration | Two parallel duration models; only one populated at a time. No DB constraint. |
| `trial_days`, `trial_completed` | Trial gating | CreateContractDialog **hides payment/contract terms until `trial_completed=true`**. RenewContractDialog ignores trial entirely. |
| `fee_type` (`salary_based | fixed | custom`) | Pricing model | Some UI options also include `flat`. Inconsistent. |
| `total_fee`, `fee_received`, `payment_mode`, `transaction_id`, `payment_screenshot_url` | Headline payment | A single primary payment captured on the contract itself, **in addition to** `contract_payments` ledger entries. |
| `advance_taken`, `advance_amount`, `advance_reason` | Advance flag | Not represented in `revenue_entries` automatically. |
| `replacements_allowed`, `replacements_used` | Replacement quota | Currently **never auto-incremented** by trigger. Only `client_replacements` rows + `clients.replacements_used` are touched on hire-as-replacement. → divergence. |
| `cancel_reason`, `cancelled_at` | Cancellation audit | Set by `updateContractStatus("cancelled")`; `cancelled_at` mirrored client-side. |
| `notes`, `custom_terms` | Free-text | Not searched anywhere. |
| `created_at`, `updated_at` | Timestamps | `updated_at` not auto-bumped by a trigger; relies on callers. |

### Adjacent tables

- `contract_payments` — append-only ledger keyed by `contract_id`. Independent of `contracts.fee_received`. Two truth sources for "how much was actually paid".
- `revenue_entries` — created automatically by trigger `sync_contract_side_effects` when `fee_received` flips true and `total_fee > 0`. Idempotent on `(entity_type, entity_id)`.
- `client_replacements` — written from Share Pipeline (`hired_as = "replacement"`) and from Replacements page.
- `client_requirements` — linked via `requirement_id`. Trigger flips its `status → matched` + sets `pipeline_stage` to a closed/hired stage and writes `assigned_maid_id`.
- `clients.enrolled_status` → flipped to `'enrolled'` by the same trigger on first active contract.
- `maids.times_hired` → incremented `+1` by the same trigger.

## A.3 State machine (current actual behavior)

```
                 ┌────────────────────────────────────────────┐
                 │           createContract()                  │
                 │  (UI default status = "active")             │
                 └─────────────────┬───────────────────────────┘
                                   │
                              [INSERT row]
                                   │
              DB↑ sync_contract_side_effects on INSERT
                                   │
                ┌──────────────────┼──────────────────────────┐
                │                  │                          │
        requirement.status     clients.enrolled_status   maids.times_hired
        = "matched"            = "enrolled"              += 1
        pipeline_stage = Hired
        assigned_maid_id set
                                   │
                                   ▼
                              ┌────────┐
                              │ active │◀──────┐
                              └───┬────┘       │
              ┌───────────────────┼───────────────┐
              │                   │               │
   APP↑ Contracts.tsx           updateContractStatus()      RenewContractDialog
   page-bounded sweep:            from ContractsList:        marks old as
   if end_date < now              cancel / complete          "completed" or "replaced"
   ⇒ status = "completed"                                    AND inserts new contract
                                                             with renewal_of
                                   │
                                   ▼
                ┌───────────┬───────────┬────────────┐
                │           │           │            │
            completed   cancelled    replaced     (expired→completed via APP sweep)
```

**Gaps in the machine**:

1. **`draft` exists in TS type but is never created** by any UI path.
2. **`expired`** is a status mentioned in the Contracts.tsx filter dropdown (`"expired"`), but no code path ever writes that string — expired contracts become `completed`. UI filter is therefore dead.
3. The “auto-complete expired actives” sweep runs only over the **current page slice (50 rows)**. Contracts on other pages stay `active` past their `end_date` until someone visits that page.
4. `replaced` is set by `RenewContractDialog` only when the renewal type is `replace`. It is not used elsewhere.
5. `cancel_reason` collection is required by code but the dropdown source is `reason_catalog` only on the Filters side; cancel dialog actually accepts free text in the `opts`. Two vocabularies.

## A.4 Lifecycle flows (button-by-button)

### A.4.1 Create
- Entry: profile CTA, Share Pipeline `hired/new_contract`, Contract Trigger Picker.
- Validates: requirement selected; trial-gate before payment fields.
- `createContract()` does a **UI-side duplicate check** (`hasActiveContractForRequirement`) **+** DB unique partial index `contracts_one_active_per_requirement` enforces the same.
- On success: side effects fire via trigger (A.2).
- Activity log: `"client_edited"` action with description `"Contract created"`. (Semantically wrong action_type — should be `contract_created`, but ActionType enum doesn’t include it.)

### A.4.2 Edit
- **There is no first-class edit flow.** Updates happen only as:
  - status changes (`updateContractStatus`)
  - payment additions (`contract_payments` table)
  - cancellation (status + reason)
- Fee, dates, terms, replacements_allowed are **immutable post-create** through UI. Risk: any mid-contract correction requires SQL access.

### A.4.3 Extend (Renew → extend)
- `RenewContractDialog` with `renewType="extend"`:
  - Marks current contract `completed` (if active).
  - Inserts a NEW contract for the same maid+client+requirement, `renewal_of = old.id`, fresh `start_date / end_date / months`.
  - Inherits: `fee_type`, `total_fee`, `replacements_allowed`, `custom_terms`, `template_type`.
  - **`trial_completed: true`** is forced.
  - Replacement counter is NOT reset and NOT carried over visibly — new contract starts from `replacements_used = 0`, `replacements_allowed = old.replacements_allowed`. (Business question: do extensions reset replacement quota?)

### A.4.4 Renew (Renew → replace)
- Same as extend but maid changes to a new selection. Old contract → `replaced`. New contract → fresh row.
- No `client_replacements` row inserted. So a replacement-via-renewal **does not** show up in the Replacements page or count toward `clients.replacements_used`.

### A.4.5 Complete
- `updateContractStatus(id, "completed")` from ContractsList / RenewContractDialog.
- Does NOT auto-close the requirement (only `cancelled` / `replaced` paths can optionally reopen it).
- Does NOT mark `fee_received` true.

### A.4.6 Cancel
- `updateContractStatus(id, "cancelled", { cancel_reason, reopenRequirement })`.
- Sets `cancelled_at = now()`.
- If `reopenRequirement=true`: requirement → `status="open"`, `assigned_maid_id=null`, `pipeline_stage="Searching"`.
- Does NOT decrement `maids.times_hired`. Does NOT undo `clients.enrolled_status`.
- Does NOT reverse the auto-created `revenue_entries` row.

### A.4.7 Expire
- DB-side: nothing. No trigger or cron.
- App-side: `Contracts.tsx` sweep on render — only the **current page**.
- Result: globally inconsistent expired-state; depends on user navigation.

### A.4.8 Delete
- **No UI delete action for contracts exists.** Grep confirms no `delete().eq("contracts"...)` call from the client.
- `deleted_at` column does **not** exist on `contracts` (unlike `maids` / `clients`). So neither soft nor hard delete is implemented end-to-end.
- Implication: contracts are immortal records, only state-mutated.

## A.5 Side effects — full enumeration

DB↑ trigger `sync_contract_side_effects`:
- on `INSERT active+requirement_id`: mark requirement matched + assign maid + flip client to enrolled + bump `maids.times_hired`.
- on `INSERT` or `UPDATE` flipping `fee_received true`: auto-insert `revenue_entries` row (idempotent).

APP↑:
- `activityLogger.logActivity()` writes to `activity_logs` (action_type misuse noted above).
- `Contracts.tsx` auto-completes expired actives (page-scoped).
- `SharePipelineView` increments `clients.replacements_used` in app code (race-prone — read-modify-write without RPC).
- `ShareWithClientDialog` increments `maids.times_shared` similarly.

Missing / asymmetric:
- No decrement on cancel/replace.
- No `notifications` rows on contract events.
- No bumping of `manual_tasks` (e.g., auto-create "Renewal due" task 30d before `end_date`).

## A.6 Replacement interaction (contract side)

- `contracts.replacements_used` is **never touched** by any current code path — checked across the repo. UI shows `🔄 used/allowed`, but `used` will always be `0` unless someone writes it manually.
- The real replacement counter lives on the **client**, not the contract (`clients.replacements_used`, incremented by SharePipelineView only).
- `Replacements.tsx` operates on a separate model (replacement *requests* with `status` like `searching/profile_sent/trial/maid_assigned/closed`). It is not joined to `contracts` at all.

**Business-logic gap**: there are arguably three different "replacement" concepts:
1. Replacement *quota* (`contracts.replacements_allowed` / `replacements_used`) — per contract.
2. Replacement *history* (`client_replacements` rows) — per client.
3. Replacement *pipeline* (Replacements page) — per replacement request.
None of them are wired together. Need explicit business rules before unifying.

## A.7 Payment / revenue interaction

- Headline fee → `contracts.total_fee`.
- Single-flag receipt → `contracts.fee_received` (auto-emits one `revenue_entries` row).
- Detailed ledger → `contract_payments` (cash-in events; no revenue auto-link).
- Advances → `contracts.advance_taken/amount/reason` — **does not** create a revenue entry, does not show in `contract_payments`.
- Refunds → no model exists.
- Commissions → no model exists.

Risk: payment reporting may double-count if someone flips `fee_received` AND adds matching rows in `contract_payments`, or under-count if only the ledger is used (no revenue auto-entry for ledger rows).

## A.8 Contracts UX audit

| Pain point | Severity | Notes |
|---|---|---|
| No edit flow | High | Any correction (wrong fee, wrong end date) is impossible from the UI. |
| Two duration models (`months` / `custom_duration`) | Medium | Easy to author inconsistent rows. |
| Trial-gate only on Create, not Renew | Medium | Renewals skip the gate entirely. |
| "Expired" filter option does nothing | Low | Dead option in dropdown. |
| Cancel reason ≠ Filter vocab | Medium | Free text vs `reason_catalog`. |
| "Replacement" pill on contracts is always 0/N | Medium | Quota counter unwired. |
| Page-scoped auto-expire sweep | Medium | Inconsistent global state. |
| `template_type` filter values ≠ `CONTRACT_TEMPLATES` keys | Low | Cosmetic but confusing. |
| `fee_type` values diverge between Create dialog and Filters | Low | `flat` vs `fixed`. |
| No "renewal due" reminder | Medium | Manual follow-up only. |

---

# PART B — MAID SHARING SYSTEM

## B.1 Two distinct sharing tracks (currently coexist)

| Track | Storage | Surface | Audience |
|---|---|---|---|
| **Public link** sharing | Nothing persisted per share; URL is `/maid/:id` public route | `ShareWithClientDialog` "Copy link" + `PublicMaidProfile.tsx` reads `maids` row directly | Anyone with the link |
| **Pipeline** sharing (tracked) | `profile_shares` table | `ShareWithClientDialog` → inserts row; `SharePipelineView` displays/edits status | Specific client linked in the system |

Both tracks are triggered from the same UI dialog but produce different data. A user clicking “share” doesn’t see the conceptual difference.

## B.2 `profile_shares` schema (truth)

Key fields:
- `maid_id`, `client_id`, `shared_by`
- `status` ∈ `shared / shortlisted / trial / hired / rejected` (enforced only client-side)
- `trial_scheduled`, `trial_days`, `trial_start_date`, `trial_end_date`, `trial_status`, `trial_notes`
- `hired_as` ∈ `replacement / new_contract`
- `rejection_reason`, `status_reason`, `status_history` (JSONB append log)
- `notes` (free text, append-style with timestamps via UI)

Constraints: none beyond defaults. Duplicate guard is **UI-only** (`ShareWithClientDialog` checks for `(maid_id, client_id)` existence before insert). No DB unique index → race-prone.

## B.3 Public profile data exposure

`PublicMaidProfile.tsx` does `select("*").from("maids")` → the **entire** maid row is returned to the browser of any anonymous viewer. Filtering of sensitive fields happens **only in the renderer** (`DynamicProfile` with `viewer="client"`) — meaning:

- `phone`, `alt_phone`, `aadhaar_number`, `partner_aadhaar_number`, `address_*`, `current_address`, `caller_notes`, `acquisition_cost`, `referred_by_*`, `lead_source*` are **fetched** even though they are not displayed.
- Anyone inspecting the network response sees the full row.

This is the single biggest privacy risk in the audit. Browser-side masking is not a security boundary.

RLS policies on `maids` are `Authenticated users can view maids` → so unauthenticated users actually **can’t** read `maids` directly. But the project runs with `DEV_AUTO_LOGIN` (admin@kaamvali.test), and the public page assumes the session exists. In production with anonymous viewers this select would just fail (returns no row) — so the page is currently broken for true unauthenticated traffic. Confirmation needed: is this page intended to be public, or is auth assumed?

## B.4 Public-fields configuration

`company_settings.public_fields` stores a JSON map (`name/photo/salary/skills/location/experience`). It is loaded but **not consulted** by `PublicMaidProfile`. The dynamic profile config is driven instead by `profile_fields` rows (`is_visible_client`). Two parallel visibility systems.

## B.5 Sharing formats

| Format | Implemented? | Notes |
|---|---|---|
| Public web page | Yes | `/maid/:id` route via `PublicMaidProfile`. |
| WhatsApp text card | Yes | `getMaidShareText()` in `whatsappUtils.ts`. Includes phone — clients see operator phone, not maid phone. |
| `wa.me` direct share | Yes | `getWhatsAppShareLink()`. |
| PDF | Yes | `src/lib/pdfProfile.ts` generates client-facing PDF. |
| Image card | No | Not implemented. |
| Profile preview modal | Partial | `DynamicProfile` reused everywhere. |
| Media gallery / document downloads | Gated by `canDownloadDocs` prop — public page passes `false`. |

## B.6 Access control / lifecycle

- **No link expiry.** The public URL is just `/maid/:id` — permanent until the maid is soft-deleted (`deleted_at` set), and even then the URL fetch will simply return null.
- **No revoke** beyond toggling `company_settings.sharing_enabled` globally (kill-switch for *all* public sharing) or soft-deleting the maid.
- **No signed URLs** for documents. The `maid-documents` bucket is private; documents are surfaced via stored URLs in `maids.documents` JSON. If those are signed URLs, they expire individually; if storage paths, they would need signing. Need to verify how `documents[].url` is generated at upload time.
- **No per-share tokens.** `profile_shares` rows don’t produce a unique link — they’re just internal tracking.
- **No role gating** on who can share.

## B.7 Tracking / analytics

| Metric | Where | Reliable? |
|---|---|---|
| `maids.times_shared` | `ShareWithClientDialog` does read-modify-write | Race-prone; counts only pipeline shares, not "copy link" usage. |
| `maids.times_shortlisted` | Set somewhere in pipeline status transitions? | Grep shows no writer. Likely dead column. |
| `maids.times_hired` | DB trigger on active contract insert | Reliable. |
| Public page view counts | Not tracked | None. |
| Click logs on WhatsApp links | Not tracked | None. |
| Share expiry events | N/A | No expiry concept. |

## B.8 Sharing UX audit

| Pain point | Severity | Notes |
|---|---|---|
| Two sharing concepts under one button | High | Operators don’t know if they’re "tracking a share" or just copying a link. |
| Full `maids.*` returned to public page | **Critical (privacy)** | See B.3. |
| Two visibility configs (`public_fields` vs `profile_fields`) | Medium | One is dead. |
| No link expiry / revoke | High for ops | Once shared, always shared. |
| `times_shortlisted` always 0 | Low | Misleading metric on profiles. |
| No share analytics | Medium | Can’t answer "did the client even open it?". |
| Pipeline duplicate guard is UI-only | Medium | Concurrent operators can create dupes. |
| Notes are concatenated timestamped strings | Low | Hard to query/structure later. |

---

# PART C — REPLACEMENTS SYSTEM (brief, since it crosses both)

- `client_replacements` rows are **created in two places**: `SharePipelineView` (when hire-as-replacement), and from the Replacements page. They are not linked to a specific contract row, only to the client.
- The Replacements page maintains its own state machine (`open / searching / profile_sent / trial / maid_assigned / closed`) that does not overlap with `profile_shares.status`.
- `clients.replacements_used` is bumped only from SharePipelineView, never decremented.
- `contracts.replacements_used` exists but is wired to nothing.

Net: there is no single source of truth for "how many replacements has this client consumed", and no automatic check against `contracts.replacements_allowed` at any decision point.

---

# PART D — DATA FLOW DIAGRAMS

## D.1 Contract create (Share Pipeline → hired → new_contract)

```
User clicks "Hired" on a profile_shares row
        │
SharePipelineView.confirmStatusChange()
   ├─ UPDATE profile_shares (status, hired_as, status_history…)
   └─ open CreateContractDialog (preset clientId/maidId/shareId)
              │
              ▼
   CreateContractDialog.save()
        │
   contractService.createContract()
        ├─ APP↑ hasActiveContractForRequirement (pre-check)
        └─ INSERT contracts (status="active")
              │
        DB↑ sync_contract_side_effects (INSERT)
            ├─ client_requirements: status=matched, pipeline_stage=Hired, assigned_maid_id
            ├─ clients: enrolled_status=enrolled
            └─ maids: times_hired += 1
        APP↑ activityLogger.logActivity("client_edited","Contract created")
        APP↑ logActivity side effect: clients.last_activity_at = now()
```

## D.2 Public profile view

```
GET /maid/:id (browser)
   │
PublicMaidProfile.useEffect
   ├─ SELECT * FROM maids WHERE id = :id      ← returns full row
   └─ SELECT * FROM company_settings LIMIT 1   ← global gate (sharing_enabled)
        │
DynamicProfile (viewer="client")
   └─ reads profile_fields where is_visible_client=true → renders subset
                                                        ↑
                                              UI-only masking, not security
```

---

# PART E — PERFORMANCE / STABILITY

| Risk | Where | Type |
|---|---|---|
| Read-modify-write counters (`times_shared`, `replacements_used`) | `ShareWithClientDialog`, `SharePipelineView` | Race condition |
| Page-bounded expiry sweep doing N UPDATEs per render | `Contracts.tsx` | Wasted writes, partial state |
| Public page fetches full maid row | `PublicMaidProfile` | Privacy + bandwidth |
| No FKs on `contracts.client_id/maid_id/requirement_id` | DB schema | Orphans on deletion |
| `profile_shares` duplicate guard is UI-only | DB schema | Duplicate rows on concurrent insert |
| `replacements_used`/`allowed` divergence (contract vs client) | App logic | Stale dashboards |
| `manual_tasks` not auto-created on contract expiry approach | App | No proactive reminders |
| `activityLogger` failures swallowed silently | `activityLogger.ts` | Lost audit trail |
| `cancelled_at` set only by `updateContractStatus`, not by direct status update | App | Audit gap if any other path cancels |
| Single primary payment vs ledger duality | DB schema | Double-counted revenue |

---

# PART F — BUSINESS-LOGIC ASSUMPTIONS NEEDING CONFIRMATION

These are the places where **the code makes a choice that may not match operator intent**. Each requires a decision from product/ops before next phase.

1. **Should extending a contract reset the replacement quota?** Currently new contract starts with `used=0` regardless of old usage. (Even though old usage isn’t tracked on the contract anyway — but the same question applies for `clients.replacements_used`.)
2. **Should renewing-with-a-different-maid create a `client_replacements` row?** Currently no.
3. **Should completing/cancelling a contract decrement `maids.times_hired`?** Currently no — so the metric is "ever hired", not "currently hired".
4. **Should cancelling auto-reverse the `revenue_entries` row?** Currently no.
5. **What is the truth for "fees collected on this contract"?** `contracts.fee_received` (single flag) vs sum of `contract_payments.amount`? Today they’re independent.
6. **What is the difference between `completed` and `expired`?** Code says they’re the same. UI implies they’re different.
7. **Is `/maid/:id` intended as a truly public URL?** RLS today says no (auth required). The page assumes yes.
8. **Should there be a per-share token + link expiry?** Public sharing is permanent today.
9. **Who is allowed to cancel a contract?** No role gating; today any authenticated user can.
10. **Is the contract `edit` flow intentionally absent?** Or is it just missing?
11. **Replacement quota source of truth: client or contract?** Both columns exist; only one is used.
12. **Should `template_type` and `fee_type` vocabularies be normalized to `reason_catalog`-style admin-managed lists?**
13. **Should `profile_shares` be unique on `(maid_id, client_id)` in DB, or are repeat shares a feature?**
14. **What sensitive fields are safe for the public page?** This determines whether to switch to a server-side `select` of an allowlist or a Postgres view.
15. **Should "renewal due in 30 days" auto-generate a manual_task?**

---

# PART G — RECOMMENDED NEXT PHASES (do NOT execute yet)

In priority order, the natural follow-ups suggested by this audit:

1. **OPS.HARDEN.1 — Public profile privacy.** Switch `PublicMaidProfile` to a server-side allowlist select (RPC or Postgres view), reconcile `public_fields` vs `profile_fields`, decide on auth requirement.
2. **OPS.HARDEN.2 — Contract edit + cancel symmetry.** Add an Edit dialog; on cancel, decide reversal semantics for revenue/hired counters; collapse `completed`/`expired` (or actually implement `expired`).
3. **OPS.HARDEN.3 — Unify replacement model.** Pick one source of truth, write a migration that backfills it, retire the unused column.
4. **OPS.HARDEN.4 — Counter atomicity.** Replace read-modify-write counters with Postgres RPC (`increment_times_shared`) or DB triggers.
5. **OPS.HARDEN.5 — Reminders & lifecycle automation.** Auto-task at T-30 from `end_date`; auto-mark expired via cron edge function (not page sweep).
6. **OPS.HARDEN.6 — Share-link tokens + expiry + analytics.** Convert public URLs to `/p/:token`, store views in a new `profile_share_views` table.
7. **OPS.HARDEN.7 — Vocabulary normalization.** `template_type`, `fee_type`, `cancel_reason`, `rejection_reason` → `reason_catalog` categories.

---

# PART H — STOPPING POINT FOR THIS AUDIT

This document is intentionally analysis-only. No code in `src/`, `supabase/`, or `docs/PHASE_FILTER_FINAL_1.md` was modified. The next phase should pick **one** subsystem from PART G and start with explicit business-rule answers to the relevant questions in PART F.
