# PHASE SHARE.1 — Secure Share Token Architecture + Public Profile Hardening

## Objective

Replace the current `/share/maid/:id` flow (which leaks the full `maids` row through anon-readable RLS-less logic) with a **token-gated, server-projected, time-limited share infrastructure**. No frontend masking. No raw IDs in URLs. Sensitive fields never leave the database.

---

## 1. New canonical table — `maid_profile_shares`

```text
id                         uuid pk
token                      text unique  -- 22-char base62, crypto-random
slug                       text         -- "rajni-cook-mira-road" (display only)
maid_id                    uuid not null
client_id                  uuid null    -- optional (some shares are link-only)
shared_by_user_id          uuid null
shared_by_name             text
created_at                 timestamptz
expires_at                 timestamptz  -- default now() + 7 days
revoked_at                 timestamptz
last_viewed_at             timestamptz
views_count                int default 0
status                     text  -- active | expired | revoked
pdf_enabled                bool default false
visibility_snapshot        jsonb -- frozen allowlist at share time
cta_snapshot               jsonb -- {whatsapp, call, contact_phone}
tracking_snapshot          jsonb -- {meta_pixel_id, gtm_id} from settings
whatsapp_template_snapshot text
contact_routing_snapshot   jsonb -- which phone (agency / caller / assigned)
```

Indexes on `token` (unique), `maid_id`, `client_id`, `expires_at`.

The **snapshot** columns freeze the public projection at creation time so later edits to maid data or admin settings don't silently change what was already shared.

RLS: `authenticated` can manage (insert/select/update); anon has **no direct read**. The public page reads via an **edge function** only.

## 2. Replace `/share/maid/:id` with `/p/:slug-:token`

- New route: `/p/:handle` where `handle = "{slug}-{token}"`.
- `PublicMaidProfile.tsx` is rewritten to call edge function `public-share` with `handle` — no `supabase.from('maids')` call anywhere on this page.
- Old `/share/maid/:id` route is removed (returns 404). Any old links are dead by design — operator must reshare. This is the security fix; documented as a breaking change for stale WhatsApp links.

## 3. Edge function — `supabase/functions/public-share/index.ts`

Public (no JWT). One endpoint, two actions:

- `GET ?handle=…` → resolves token, checks expiry/revoke, increments `views_count`, returns:
  - `{ status: "active", maid: <projected>, branding, cta, pdf_enabled, tracking }`
  - `{ status: "expired" }` or `{ status: "revoked" }` → returns ONLY branding + CTA, no maid data
  - `{ status: "not_found" }` → 404
- Projection is built server-side from `visibility_snapshot` (allowlist). Sensitive fields (`phone`, `alt_phone`, `aadhaar_number`, `current_address`, `address_*`, `caller_notes`, `acquisition_cost`, `lead_source*`, `referred_by_*`, `is_blacklisted`, `partner_phone`, internal status, etc.) are **never** in the response shape.
- Photos: returns signed URL for `photo_url` only (no other docs).
- Contact phone returned per `contact_routing_snapshot` (agency phone by default).
- Rate-limit primer: log IP+token in `public_share_views` table for future throttling (insert-only, no read from public).

## 4. Public profile page rewrite

`src/pages/PublicMaidProfile.tsx` (rename internal logic, keep route name for now or migrate to `/p/:handle`):
- Fetches via `supabase.functions.invoke('public-share', { body: { handle } })`.
- Renders only fields present in the projection.
- On `expired` / `revoked` → shows branded message + WhatsApp + Call CTA only.
- `<meta name="robots" content="noindex,nofollow">` injected into `<head>` via Helmet-style effect.
- `public/robots.txt` already disallows everything ✅.

## 5. Admin config — extend `company_settings`

Add columns:
- `public_share_default_days int default 7`
- `public_visibility_allowlist jsonb` — canonical field allowlist (e.g. `["name","photo_url","age","experience_years","languages","services","skills","work_area_city","salary_min","salary_max"]`)
- `cta_whatsapp_enabled bool`, `cta_call_enabled bool`
- `contact_routing text` — `agency | assigned_caller | shared_by`
- `whatsapp_template text`
- `pixel_meta_id text`, `gtm_id text`
- `pdf_share_roles text[] default '{admin,manager_head}'`

Admin Settings page gets a new "Public Sharing" panel to edit these.

## 6. RBAC for PDF

- New helper `has_pdf_share_permission(user_id)` in `usePermissions` reading `company_settings.pdf_share_roles`.
- PDF buttons (`Download PDF`, `Share PDF`) on `MaidProfile`, `Clients`, `ShareWithClientDialog` are conditionally rendered.
- Edge function refuses to set `pdf_enabled=true` on a share if the caller's role isn't in the allowlist.

## 7. Share creation flow

`ShareWithClientDialog.tsx` is updated:
1. Inserts into `maid_profile_shares` with snapshots computed from current settings + maid row.
2. Generates `handle = slug + "-" + token` and copies `https://<host>/p/<handle>`.
3. Inserts a `manual_tasks` row: `task_type="share_followup"`, `due_date=tomorrow`, `reminder_at=+24h`, title `"Confirm share of {maid} to {client}"`.
4. Logs activity on **both** maid and client (already partially done).
5. Increments `times_shared` atomically via new RPC `increment_maid_shared(maid_id uuid)` (fixes the race-prone read-modify-write).

## 8. CRM linkage (cross-display)

- `MaidProfile`: new "Shared With" section listing `maid_profile_shares` joined to `clients` → "Shared with Neeta by Rahul · 3 days ago · 12 views · Active/Expired".
- `ClientProfile`: new "Profiles Received" section listing shares for this client.
- Both have "Revoke" button (sets `revoked_at = now()`, status = `revoked`).

## 9. Lifecycle

- A cron edge function `share-lifecycle-sweep` runs daily: marks `status='expired'` where `expires_at < now() AND status='active'`. (Plain SQL, no destructive ops.)
- Manual "Re-share" button on expired entries creates a fresh row (new token, new 7-day window).

## 10. What we explicitly do NOT do in this phase

- No CTA click tracking, no shortlist/interested/rejected actions, no Meta Pixel firing, no GTM injection — only the **snapshot columns** and view counters are wired. Architecture is ready, UI defers to SHARE.2.
- No SEO landing pages, no public listing endpoints.
- No changes to contracts, replacements, dashboard, filters, MatchEngine.

## 11. Migration strategy

1. Migration A — create `maid_profile_shares`, `public_share_views`, extend `company_settings`, add `increment_maid_shared` RPC.
2. Deploy edge function `public-share`.
3. Frontend swap: new `/p/:handle` route, rewrite of `PublicMaidProfile`, update of `ShareWithClientDialog`.
4. Keep old `/share/maid/:id` mounted for **one release** returning a "This link format is no longer supported — please request a new link" page (no data leak). Remove next phase.
5. No backfill — historic `profile_shares` rows remain for analytics; new shares go into `maid_profile_shares`. (Or we backfill if you prefer — see Decision D below.)

## 12. Security posture summary

| Risk before | Mitigation |
|---|---|
| Anon SELECT on `maids` returned all columns | Anon has no `maids` access; only edge fn projection |
| Raw UUID in URL → enumerable | 22-char crypto token, ~131 bits entropy |
| Frontend masking trusted | Sensitive fields never serialized server-side |
| Stale WhatsApp links live forever | 7-day default expiry + revoke |
| Race on `times_shared` | Atomic RPC `increment_maid_shared` |
| Search engines could index | `noindex,nofollow` meta + robots.txt disallow |

---

## Decisions I need from you before writing code

**A. URL format.** Confirm `/p/{slug}-{token}` (e.g. `/p/rajni-cook-mira-road-X7K2PqWv9aLm`). Alternative: `/p/{token}` only (shorter, no slug). Slug helps WhatsApp previews; token alone is more uniform.

**B. Expiry default.** Confirm 7 days. Should admin be able to pick 1d / 7d / 30d / never per share, or just one global default?

**C. PDF RBAC default.** Who can generate/share PDFs by default? Suggestion: `admin` + `manager_head` only.

**D. Old `profile_shares` table.** Three options:
  1. Keep it for legacy/analytics; new shares go to `maid_profile_shares`.
  2. Replace it entirely; migrate existing rows into the new table (no tokens, marked as `legacy`).
  3. Rename + extend `profile_shares` in-place (riskier, touches more code).
  My recommendation: **(1)** — cleanest, zero risk to existing flows (assignment manager, pipeline view).

**E. Visibility allowlist seed.** What fields are safe to expose by default? My proposal:
  `name, photo_url, age, gender, religion, community (optional), languages, services, primary_service, skills, work_type, work_hours, experience_years, salary_min, salary_max, work_area_city_only, available_now, joining_urgency`
  Excluded: phone, alt_phone, aadhaar_number, full address, native_place, caller_notes, lead_source*, referred_by_*, acquisition_cost, is_blacklisted*, partner phone/aadhaar, internal status.

Reply with answers (or just "go with your recommendations") and I'll execute as four sequential commits: (1) DB migration, (2) edge function, (3) frontend swap + dialog, (4) CRM linkage panels + cron.
