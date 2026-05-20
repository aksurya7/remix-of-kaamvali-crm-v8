# PHASE SHARE.1 — Secure Share Token Architecture (Engineering Report)

## Summary

Replaced the privacy-leaking `/share/maid/:id` flow (which fetched the full `maids` row through the anon-readable client) with a **token-gated, server-projected, time-limited** share infrastructure. Sensitive PII (phone, Aadhaar, full address, caller notes, lead source, blacklist status, etc.) is now physically impossible to surface on public links.

## Schema

### New table `maid_profile_shares`
One row per share link. Snapshot columns freeze the public projection at share time so later admin edits don't silently change what was already shared.

| Column | Purpose |
|---|---|
| `token` (unique) | 22-char base62, ~131 bits entropy. Crypto-random. |
| `slug` | Human-readable prefix for WhatsApp previews. |
| `maid_id`, `client_id`, `shared_by_user_id` | CRM linkage. `client_id` nullable for link-only shares. |
| `created_at`, `expires_at`, `revoked_at` | Lifecycle. Default 7-day expiry. |
| `last_viewed_at`, `views_count` | Tracking foundation. |
| `status` | `active | expired | revoked`. Computed live on read; nightly sweep marks stale. |
| `pdf_enabled` | RBAC gate; only roles in `pdf_share_roles` can set true. |
| `visibility_snapshot` | jsonb allowlist; only listed fields are projected. |
| `cta_snapshot`, `tracking_snapshot`, `contact_routing_snapshot`, `whatsapp_template_snapshot` | Frozen branding/CTA at share time. |

RLS: only `authenticated` can manage. Anon role has no read access.

### New table `public_share_views`
Insert-only view log (no anon read, no anon insert — only service-role edge function writes). Stores hashed IP, UA, referrer. Foundation for future rate-limiting and analytics.

### `company_settings` extension
- `public_share_default_days` (7)
- `public_visibility_allowlist` (jsonb of safe field names)
- `cta_whatsapp_enabled`, `cta_call_enabled`
- `contact_routing` (`agency | assigned_caller | shared_by`)
- `whatsapp_template`
- `pixel_meta_id`, `gtm_id`
- `pdf_share_roles` (default `{admin, manager_head}`)

### Helper RPCs
- `increment_maid_shared(_maid_id)` — atomic, replaces the race-prone read-modify-write on `maids.times_shared`.
- `increment_share_view(_share_id)` — atomic view counter.
- `sweep_expired_shares()` — flips `active` → `expired` where `expires_at < now()`. Returns count.

## Token lifecycle

```
[create]  active   ──(expires_at < now)──►   expired
   │                                             ▲
   │                                             │ (manual reshare creates a new row)
   └───(operator hits Revoke)──►   revoked
```

Both `expired` and `revoked` are terminal. The page still loads but **never returns maid data** — only branding + CTAs + a "request fresh link" message.

## Public data projection (server-side allowlist)

`supabase/functions/public-share/index.ts` is the **only** code path through which anonymous users can read maid data. It:

1. Resolves `handle` → `token` (last `-`-segment).
2. Loads share row via service role.
3. Computes live status (revoked > expired > active).
4. If not active → returns `{ status, branding, cta }` only.
5. If active → loads maid row, **projects through the snapshot allowlist intersected with a hard blocklist** (`HARD_BLOCKLIST` constant) so even an accidental allowlist edit cannot leak `phone`, `aadhaar_number`, `address_flat`, `caller_notes`, `lead_source*`, blacklist fields, etc.
6. Logs view (atomic RPC + best-effort hashed-IP log).
7. Returns `{ status: "active", maid: <projected>, branding, cta, pdf_enabled, tracking, maid_ref, expires_at }`.

## URL structure

- New: `/p/{slug}-{token}` e.g. `/p/rajni-cook-mira-road-Xk7P2qWv9aLm4yT3eRb8`
- Old `/share/maid/:id` route is now a **deprecation stub** that never queries `maids` — it shows a branded "this link format is no longer supported" page with a Call/WhatsApp CTA. Will be removed in SHARE.2.

## Frontend changes

- `src/lib/shareToken.ts` — token + slug + URL helpers.
- `src/components/shared/ShareWithClientDialog.tsx` — rewritten: inserts into `maid_profile_shares`, generates token, copies URL, creates a 24-hour follow-up task in `manual_tasks`, increments via RPC, logs activity on both maid + client. Added "Generate link only" path for link-without-client shares.
- `src/pages/PublicShareProfile.tsx` — NEW: token-gated public profile. Renders only fields returned by edge function. Injects `<meta name="robots" content="noindex,nofollow">`. Branded expired/revoked states.
- `src/pages/PublicMaidProfile.tsx` — replaced with deprecation stub (no maid data fetch).
- `src/App.tsx` — added `/p/:handle` route.
- `src/components/shared/ShareHistoryPanel.tsx` — NEW: CRM linkage panel listing shares scoped to a maid or a client, with copy / open / revoke actions and live status badges. Mounted on `MaidProfile` ("Shared With") and `ClientProfile` ("Profiles Received").
- `src/hooks/usePdfSharePermission.ts` — NEW: RBAC hook reading `company_settings.pdf_share_roles`. UI gating can be wired into PDF buttons in SHARE.2.
- `src/lib/activityLogger.ts` — added `profile_received` and `share_revoked` action types.

## Security posture before vs after

| Risk before | Mitigation now |
|---|---|
| Anon SELECT on `maids` returned all columns including phone/Aadhaar/address | Anon has no `maids` access; only the edge function projection. Hard-blocklist enforced server-side. |
| Raw UUID in URL → enumerable | 22-char crypto token (~131 bits entropy). |
| Frontend masking trusted | Sensitive fields never serialized server-side. Even if a snapshot allowlist is corrupted, blocklist still filters. |
| Stale WhatsApp links live forever | 7-day default expiry + Revoke. Expired pages serve only branding + CTA. |
| Race on `times_shared` | Atomic RPC `increment_maid_shared`. |
| Search engines could index | `noindex,nofollow` meta injected on both public routes; robots.txt already disallows. |
| No share audit trail | `activity_logs` rows on both `maid` and `client` per share + revoke. Share table itself is permanent history. |

## CRM linkage

- Maid profile → "Shared With" panel shows: client name (or "Link share"), shared-by name, date, view count, expiry, live status, revoke/copy/open buttons.
- Client profile → "Profiles Received" panel shows the mirror view.
- Both pull from `maid_profile_shares` directly (RLS allows authenticated read).

## Follow-up confirmation

Every share insert also creates a `manual_tasks` row:
- `task_type = "share_followup"`
- `due_date = +1 day`, `reminder_at = +24h`
- `assigned_to_user_id = sharer`
- `entity_type = "maid"`, plus `client_id` if applicable
- Title: `Confirm share of {maid} → {client}`
- Notes contain the full share URL + expiry

Integrates with existing tasks/reminders/calendar systems with no further code.

## Performance

- Public path: 1 edge-fn invocation = 3 cheap indexed queries (`token` unique idx, settings, maids by PK), 1 RPC + 1 best-effort log insert. Mobile p95 should sit well under 400ms cold.
- Token lookup is O(1) via unique index.
- View log insert is best-effort and never blocks the response.

## What was NOT done (deferred to SHARE.2)

- Meta Pixel / GTM script injection on `PublicShareProfile` (the snapshot columns are populated; rendering deferred).
- CTA click-tracking, shortlist/interested/rejected actions, PDF-share inside the public page.
- Cron job to call `sweep_expired_shares()` (function exists; needs `pg_cron` schedule).
- Admin Settings UI panel for the new `company_settings` columns (defaults are sensible; CRUD UI in SHARE.2).
- PDF button gating in `MaidProfile` (`usePdfSharePermission` is ready to consume).
- Backfill of legacy `profile_shares` into `maid_profile_shares` (intentionally kept separate; legacy table still powers assignment/pipeline).

## Known limitations / remaining gaps

- **Old WhatsApp links are dead** — by design. Operators must reshare. Documented and surfaced via the deprecation page with a Call/WhatsApp CTA.
- No per-share expiry override UI (only global default). One-line addition to the dialog when needed.
- `public_share_views` IP-hash uses `token` as salt, so the same visitor on two different links is unlinkable — good for privacy, less useful for unique-visitor counting. Acceptable for phase 1.
- Rate-limit table exists but no enforcement yet — wire when abuse is observed.

## Migration strategy delivered

1. ✅ DB migration (table + RLS + RPCs + settings columns)
2. ✅ Edge function `public-share` (verify_jwt=false, hard-blocklist projection)
3. ✅ Frontend swap (`/p/:handle` route, dialog rewrite, deprecation stub on `/share/maid/:id`)
4. ✅ CRM linkage panels mounted on both profile pages
5. ⏳ (Deferred) cron + admin UI in SHARE.2

## Files

```
NEW   supabase/functions/public-share/index.ts
NEW   src/lib/shareToken.ts
NEW   src/pages/PublicShareProfile.tsx
NEW   src/components/shared/ShareHistoryPanel.tsx
NEW   src/hooks/usePdfSharePermission.ts
EDIT  supabase/config.toml                          (+ function block, verify_jwt=false)
EDIT  src/App.tsx                                   (+ /p/:handle route)
EDIT  src/pages/PublicMaidProfile.tsx               (full rewrite → deprecation stub)
EDIT  src/components/shared/ShareWithClientDialog.tsx (full rewrite → tokenized share)
EDIT  src/pages/MaidProfile.tsx                     (+ ShareHistoryPanel)
EDIT  src/pages/ClientProfile.tsx                   (+ ShareHistoryPanel)
EDIT  src/lib/activityLogger.ts                     (+ profile_received, share_revoked)
```
