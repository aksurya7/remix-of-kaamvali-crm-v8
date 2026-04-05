

# KaamCRM — Complete Developer-Level Technical Report

---

## 1. EXISTING FEATURES (Built & Working)

### 1.1 Maid Registration (5-Step Wizard)
- **What it does**: Multi-step form to register maid profiles with validation, file uploads, and DB persistence
- **Files**: `src/pages/Register.tsx`, `src/components/registration/BasicInfoStep.tsx`, `LocationStep.tsx`, `ServiceSelectionStep.tsx`, `SkillsStep.tsx`, `DocumentsStep.tsx`, `ReadinessDialog.tsx`, `StepIndicator.tsx`
- **Status**: COMPLETE — saves to Supabase `maids` table, uploads photos/docs to `maid-documents` storage bucket
- **Incomplete**: `start_time` and `end_time` fields collected in UI but NOT saved to database (no corresponding DB columns). `languages_detailed` (proficiency levels) collected but only flat `languages[]` array is saved — proficiency data is lost.

### 1.2 Dashboard (Analytics)
- **What it does**: Shows stat cards (Total/Active/Inactive/New This Month/Avg CAC), pie charts (by service, lead source), bar charts (work hours, top locations), top maids, recent registrations
- **Files**: `src/pages/Dashboard.tsx`, `src/components/dashboard/StatCard.tsx`
- **Status**: COMPLETE — fetches real data from Supabase. Uses Recharts via shadcn chart components.
- **Incomplete**: No caller-level performance tracking. No date range filters. Export button on Admin Settings page still uses `mockMaids` instead of real data (line 103 of AdminSettings.tsx).

### 1.3 Maid Directory (List + Search + Filter)
- **What it does**: Lists all maids with search (name/phone/area) and service-type filter badges. Each row links to profile, has Call and PDF download actions.
- **Files**: `src/pages/MaidList.tsx`
- **Status**: COMPLETE — queries Supabase, client-side filtering
- **Incomplete**: No advanced filters (salary range, experience, work type, hours, language). No pagination — loads all records.

### 1.4 Maid Profile (Detail View)
- **What it does**: Full profile page showing photo, basic info, skills per service (check/unchecked grid), cook details, performance metrics, documents, and PDF download
- **Files**: `src/pages/MaidProfile.tsx`
- **Status**: COMPLETE — reads from Supabase by ID
- **Incomplete**: No edit functionality. Profile is read-only. No way to update maid details from this page.

### 1.5 Client Requirements (CRUD + Match Engine)
- **What it does**: Tabs for listing clients, adding new requirements, and running the match engine. Match engine uses configurable weighted scoring (Service 30, Location 25, Salary 20, Hours 15, Experience 5, Language 5). Shows fulfillment probability and per-parameter score breakdown.
- **Files**: `src/pages/Clients.tsx`
- **Status**: COMPLETE — saves/reads from Supabase `clients` table
- **Incomplete**: No client edit or delete. No status management (open/matched/closed transitions). Language matching is weak — gives full score if maid has ANY language, doesn't compare against client's needs.

### 1.6 AI Chat Assistant
- **What it does**: Natural language database interface. Detects intent (add_maid, add_client, update, find_match). Shows double-confirmation before writes. Match results in table with scores and View Profile links. Queries knowledge base for unknown topics.
- **Files**: `src/pages/ChatAssistant.tsx`, `src/lib/chatParser.ts`
- **Status**: FUNCTIONAL — rule-based NLP (regex extraction), no LLM. Handles add/update/match/count queries.
- **Incomplete**: NOT using any AI model — purely regex/keyword parsing. Update only works for phone/salary/area. No client update. Cannot handle complex or ambiguous queries. Chat history resets on page reload (not persisted).

### 1.7 Bulk CSV Upload
- **What it does**: Upload maids or clients via CSV. Preview data before import. Download CSV template.
- **Files**: `src/pages/BulkUpload.tsx`
- **Status**: COMPLETE — uses `papaparse` for CSV parsing, row-by-row Supabase insert
- **Incomplete**: No duplicate detection. No validation before upload (e.g., phone format). Row-by-row insert is slow for large datasets.

### 1.8 Admin Settings
- **What it does**: 4 tabs — Branding (company name, logo, color, max employees), Skill Fields (read-only view of skills per service), PDF Template (toggle fields, edit T&C text), Knowledge Base (CRUD articles)
- **Files**: `src/pages/AdminSettings.tsx`, `src/components/admin/ProfileTemplateSettings.tsx`
- **Status**: FUNCTIONAL
- **Incomplete**: Skill Fields tab is read-only (says "Custom field management will be available with full admin roles"). PDF template saved to `localStorage` only — not synced across devices/users. Export All button uses `mockMaids` not real data. `max_employees` field exists but no auth/role system to enforce it.

### 1.9 PDF Profile Generation
- **What it does**: 3-page PDF — Page 1: company header + photo placeholder + basic info table + work details. Page 2: compensation + skill tables + cook details. Page 3: Terms & Conditions. Template controls field visibility.
- **Files**: `src/lib/pdfProfile.ts`
- **Status**: FUNCTIONAL
- **Incomplete**: Photo is always a grey placeholder rectangle — does NOT embed actual maid photos even when `photo_url` exists. No multiple template designs (user requested 4-5 designs). Company color from settings not applied to PDF headers (hardcoded orange `[249, 115, 22]`).

### 1.10 Excel Export
- **What it does**: Export maids, clients, or all data to .xlsx files
- **Files**: `src/lib/exportUtils.ts`
- **Status**: COMPLETE

### 1.11 Theme/Branding System
- **What it does**: Loads primary color from `company_settings` table, applies as CSS custom property via HSL conversion
- **Files**: `src/components/ThemeProvider.tsx`
- **Status**: COMPLETE

### 1.12 Floating Chat Button
- **What it does**: Fixed FAB in bottom-right corner, navigates to `/chat`, hidden when already on chat page
- **Files**: `src/components/layout/FloatingChatButton.tsx`
- **Status**: COMPLETE

### 1.13 Readiness Dialog
- **What it does**: Shows a pre-registration checklist (photo, Aadhaar front/back) with Yes/Not Ready options
- **Files**: `src/components/registration/ReadinessDialog.tsx`
- **Status**: COMPLETE — but clicking "Not Ready" still starts registration (both buttons call `setStarted(true)`)

---

## 2. PAGES & COMPONENTS

| File | Purpose | Key UI | Connected Logic |
|---|---|---|---|
| `pages/Dashboard.tsx` | Home analytics | StatCards, PieChart, BarChart, Top Maids list, Recent Registrations | Supabase query `maids` + `clients` |
| `pages/Register.tsx` | 5-step maid registration wizard | Step indicator, form fields, Back/Next/Save buttons | Supabase insert to `maids`, file upload to `maid-documents` storage |
| `pages/MaidList.tsx` | Maid directory with search | Search input, service filter badges, maid cards with Call/PDF | Supabase query, client-side filter, `generateMaidPDF` |
| `pages/MaidProfile.tsx` | Single maid detail view | Photo/avatar, info grid, skill checklist, performance stats, documents | Supabase query by ID |
| `pages/Clients.tsx` | Client requirements + match engine | Tabs (List/Add/Match), requirement cards, weight sliders, score breakdown | Supabase CRUD `clients`, weighted `matchScore()` function |
| `pages/ChatAssistant.tsx` | AI chat assistant | Chat bubbles, markdown rendering, confirm/cancel buttons, match result table | `parseMessage()` regex NLP, Supabase CRUD, knowledge_base query |
| `pages/BulkUpload.tsx` | CSV bulk import | File dropzone, preview table, progress/error report | `papaparse`, Supabase row-by-row insert |
| `pages/AdminSettings.tsx` | Admin settings panel | Tabs (Branding/Skills/Template/KB), color picker, logo upload, KB CRUD | Supabase `company_settings` + `knowledge_base` |
| `pages/Index.tsx` | Unused/redirect | — | — |
| `pages/NotFound.tsx` | 404 page | — | — |
| `components/layout/AppLayout.tsx` | Shell with sidebar + bottom nav | Desktop sidebar (7 items), mobile bottom nav (5 items), sticky header | React Router `useLocation` for active state |
| `components/layout/FloatingChatButton.tsx` | Chat FAB | Fixed button bottom-right | `useNavigate` to `/chat` |
| `components/ThemeProvider.tsx` | Theme color provider | Context provider | Supabase `company_settings.primary_color` → CSS vars |
| `components/admin/ProfileTemplateSettings.tsx` | PDF template config | Toggle switches for 11 fields, T&C textarea, Preview button | `localStorage` read/write, `generateMaidPDF` with mock data |
| `components/dashboard/StatCard.tsx` | Stat card widget | Icon, label, value | Pure presentational |
| `components/registration/BasicInfoStep.tsx` | Step 1: name, phone, age, gender, religion | Inputs, Select, custom religion add | Parent `onChange` callback |
| `components/registration/LocationStep.tsx` | Step 2: work areas, address, native place | ComboboxInput (multi-select + custom), Textarea | Parent `onChange` |
| `components/registration/ServiceSelectionStep.tsx` | Step 3: service type selection | Service badges (toggle) | Parent `setSelectedServices` |
| `components/registration/SkillsStep.tsx` | Step 4: skills, work type/hours, cook details | Skill badge grid, tabs per service, cuisine auto-dishes, time selects | Parent `onChange`, 24hr logic |
| `components/registration/DocumentsStep.tsx` | Step 5: salary, languages, referral, docs | Language proficiency, referrer search, photo upload, doc uploads | Parent `onChange`, file refs |
| `components/registration/ReadinessDialog.tsx` | Pre-registration checklist dialog | AlertDialog with checklist | `onConfirm`/`onCancel` callbacks |
| `components/registration/StepIndicator.tsx` | Step progress bar | Step circles with labels | `currentStep` prop |
| `components/ui/combobox-input.tsx` | Select-or-type multi-select | Search input, badge list, custom add | `options`, `selected`, `onToggle`, `allowCustom` |
| `lib/chatParser.ts` | NLP message parser | — | Regex extraction for name, phone, age, salary, services, location, BHK, hours, timing, experience |
| `lib/pdfProfile.ts` | PDF generation | — | jsPDF + jspdf-autotable, `ProfileTemplate` config |
| `lib/exportUtils.ts` | Excel export | — | `xlsx` library |
| `data/serviceSkills.ts` | Static reference data | — | `SERVICE_SKILLS`, `CUISINE_DISHES`, `CUISINES`, `LANGUAGES`, `LANGUAGE_PROFICIENCY`, `RELIGIONS`, `MUMBAI_AREAS`, `WORK_HOURS_OPTIONS`, `TIME_SLOTS` |
| `data/mockData.ts` | Sample data (5 maids, 2 clients) | — | Used by PDF template preview and AdminSettings export (bug) |

---

## 3. DATABASE STRUCTURE

### Table: `maids`
| Field | Type | Required | Default | Notes |
|---|---|---|---|---|
| id | uuid | Yes | `gen_random_uuid()` | PK |
| name | text | Yes | — | |
| phone | text | Yes | — | No uniqueness constraint |
| alt_phone | text | No | null | |
| age | integer | No | null | |
| gender | text | Yes | `'female'` | |
| religion | text | No | null | |
| photo_url | text | No | null | |
| work_area | text | Yes | — | Comma-separated string |
| current_address | text | Yes | — | |
| native_place | text | No | null | |
| services | text[] | Yes | `'{}'` | Array of ServiceType keys |
| work_type | text | Yes | `'full_time'` | |
| work_hours | text | Yes | `'8'` | |
| skills | jsonb | Yes | `'{}'` | `{ service_key: [skill_strings] }` |
| cook_details | jsonb | No | null | `{ diet_type, cuisines[], best_dishes, selected_dishes[] }` |
| salary_expectation | integer | No | null | Monthly in INR |
| experience_years | integer | No | null | |
| languages | text[] | Yes | `'{}'` | Flat array, no proficiency |
| caller_notes | text | No | null | |
| referred_by_name | text | No | null | |
| referred_by_phone | text | No | null | |
| lead_source | text | Yes | `'other'` | |
| acquisition_cost | integer | No | 0 | |
| status | text | Yes | `'active'` | |
| times_shared | integer | Yes | 0 | |
| times_shortlisted | integer | Yes | 0 | |
| times_hired | integer | Yes | 0 | |
| documents | jsonb | Yes | `'[]'` | Array of `{ type, url, name }` |
| created_at | timestamptz | Yes | `now()` | |
| updated_at | timestamptz | Yes | `now()` | |

No foreign keys. No unique constraints. No indexes beyond PK.

### Table: `clients`
| Field | Type | Required | Default |
|---|---|---|---|
| id | uuid | Yes | `gen_random_uuid()` |
| client_name | text | Yes | — |
| phone | text | Yes | — |
| location | text | Yes | — |
| services_needed | text[] | Yes | `'{}'` |
| budget_min | integer | Yes | 0 |
| budget_max | integer | Yes | 0 |
| hours_needed | text | Yes | `'8'` |
| timing | text | No | null |
| bhk | text | No | null |
| num_persons | integer | No | 1 |
| live_in | boolean | No | false |
| special_requirements | text | No | null |
| status | text | Yes | `'open'` |
| created_at | timestamptz | Yes | `now()` |
| updated_at | timestamptz | Yes | `now()` |

### Table: `company_settings`
| Field | Type | Required | Default |
|---|---|---|---|
| id | uuid | Yes | `gen_random_uuid()` |
| company_name | text | Yes | `'KaamCRM'` |
| logo_url | text | No | null |
| primary_color | text | No | `'#f97316'` |
| knowledge_base_text | text | No | null |
| max_employees | integer | No | 10 |
| created_at / updated_at | timestamptz | Yes | `now()` |

### Table: `knowledge_base`
| Field | Type | Required | Default |
|---|---|---|---|
| id | uuid | Yes | `gen_random_uuid()` |
| title | text | Yes | — |
| content | text | Yes | — |
| category | text | Yes | `'general'` |
| created_at / updated_at | timestamptz | Yes | `now()` |

### RLS Policies
ALL tables have permissive `true` policies for both `anon` and `authenticated` roles (SELECT, INSERT, UPDATE, DELETE). **No authentication is implemented** — the app is completely open.

### Storage
- Bucket: `maid-documents` (public). Used for photos, Aadhaar scans, logos.

---

## 4. USER FLOWS

### Maid Registration Flow
1. User navigates to `/register`
2. ReadinessDialog appears asking if documents are ready → both "Yes" and "Not Ready" proceed to form
3. **Step 0 (Basic Info)**: Name*, Phone* (10-digit validation), Alt Phone, Age, Gender (select), Religion (select + custom add)
4. **Step 1 (Location)**: Work Areas* (ComboboxInput multi-select from MUMBAI_AREAS + custom), Current Address* (textarea), Native Place (ComboboxInput)
5. **Step 2 (Services)**: Select 1+ service types via badge toggles
6. **Step 3 (Skills)**: Work Type* (full_time/part_time/live_in), Work Hours* (1-13, 24). If not 24hrs: start/end time selects. Per-service skill badge grid + custom skill input. If "cook" selected: diet type, cuisine badges → auto-populated dish badges, best dishes text.
7. **Step 4 (Documents)**: Salary, Experience, Languages (badge select + proficiency dropdown + custom), Lead Source, Acquisition Cost, Referral (name/phone + search existing), Caller Notes, Photo upload, Aadhaar front/back uploads, Extra docs.
8. Click "Save Maid" → uploads files to Supabase Storage → inserts row to `maids` table → toast notification → resets form

### Client Addition Flow
1. Navigate to `/clients` → "Add New" tab
2. Fill: Client Name, Phone, Location (Select from MUMBAI_AREAS), Timing, Budget Min/Max, BHK, Hours Needed, Services (badge toggle), Special Requirements
3. Click "Save Requirement" → inserts to `clients` table → refreshes list → switches to "list" tab

### After Data is Saved
- Maid appears in Dashboard stats, Maid Directory, and is matchable in Clients and Chat
- Client appears in Requirements list with "Match" button
- No notifications are sent (WhatsApp/SMS/Email not implemented)

---

## 5. LOGIC IMPLEMENTED

### Validation Rules
- **Phone**: 10-digit regex `/^\d{10}$/` on `phone` field in BasicInfoStep (UI-only red border + error text). No server-side validation.
- **Step progression**: `canNext()` in Register.tsx checks: Step 0 requires name + valid phone. Step 1 requires work_areas or work_area_other + current_address. Step 2 requires 1+ service. Step 3 requires work_type + work_hours.
- **No validation** on: age range, salary amount, duplicate phone numbers, client fields

### Duplicate Checks
- **NONE**. No duplicate phone check on maid or client registration. Chat assistant also inserts without checking.

### Matching Logic (Clients.tsx)
Weighted scoring function `matchScore()`:
- **Service** (default 30): `(overlapping_services / needed_services) * weight`
- **Location** (default 25): Full score if maid's `work_area` contains client's `location` (case-insensitive substring)
- **Salary** (default 20): Full score if `salary_expectation <= budget_max`. Half score if within 120%.
- **Hours** (default 15): Full score if `maid_hours >= client_hours`
- **Experience** (default 5): `min(weight, (years/10) * weight)`
- **Language** (default 5): Full score if maid has ANY language (does not compare to client needs)

Fulfillment probability = `% of maids scoring >= 60%`

### Chat Match Logic (ChatAssistant.tsx)
Simplified `computeMatchScore()`: Service 40%, Location 25%, Salary 25%, Hours 10%. No experience or language.

### Search/Filter Logic (MaidList.tsx)
Client-side only: name substring OR phone substring OR work_area substring, plus optional single service type filter.

---

## 6. MISSING / INCOMPLETE FEATURES

### Not Implemented
- **Authentication & Authorization**: No login/signup. No user roles (admin/caller). No per-user data scoping.
- **Caller Performance Tracking**: No concept of which caller registered which maid. No incentive reports.
- **Notifications**: No WhatsApp, SMS, or Email notifications after registration.
- **Maid/Client Edit**: No edit form for existing records (profile page is read-only). Only chat can update 3 fields.
- **Client Edit/Delete**: No way to modify or remove client requirements.
- **Maid Status Management**: Status field exists but no UI to change active/inactive/on_hold.
- **Multiple PDF Designs**: Only 1 template. User requested 4-5 designs.
- **Photo in PDF**: Photo placeholder only — doesn't embed actual photos even when URL exists.
- **Dashboard Customization**: No drag/rearrange or toggle widgets.
- **Notification Integration Settings**: No admin UI for notification channel configuration.
- **Real AI in Chatbot**: Purely regex-based. Not connected to any LLM model.

### Partially Built / Placeholder
- **Skill Fields Admin**: Tab exists but is read-only with "will be available" message
- **Max Employees**: Field saved but no enforcement (no auth system)
- **Language Proficiency**: Collected in UI (`languages_detailed`) but only flat array saved to DB
- **Start/End Time**: Collected in SkillsStep but NOT persisted to DB (no columns)
- **Readiness Dialog**: "Not Ready" button has same effect as "Yes" — both proceed
- **AdminSettings Export**: Uses mock data instead of real DB data (line 103)
- **ProfileTemplate Preview**: Uses mock data, not real maid from DB (line 30 of ProfileTemplateSettings.tsx)

### Known Bugs
- `company_settings` table has no seed row — `saveSettings()` only does UPDATE, never INSERT. If no row exists, settings cannot be saved (the `existing` check returns null, and there's no INSERT fallback).
- `updated_at` trigger function exists (`update_updated_at_column`) but NO triggers are attached to any table — `updated_at` is never auto-updated.

---

## 7. PERFORMANCE & LIMITATIONS

### Scalability Issues
- **No Pagination**: All pages (`Dashboard`, `MaidList`, `Clients`) fetch ALL records with `select("*")`. At 1000+ maids this will be slow and hit Supabase's default 1000-row limit.
- **Row-by-row CSV Upload**: `BulkUpload.tsx` inserts one record at a time in a loop. For 500+ rows this is extremely slow and could timeout. Should use batch insert.
- **Client-side Filtering Only**: All search/filter happens in the browser. No server-side filtering, pagination, or full-text search.
- **No Indexes**: Beyond primary keys, no database indexes on frequently queried columns (phone, services, work_area, status).

### Performance Bottlenecks
- **Dashboard**: Makes 2 full-table queries on every mount with no caching (no React Query `useQuery` — uses raw `useEffect` + `useState`). TanStack React Query is installed but not used for data fetching.
- **Match Engine**: Computes scores for ALL maids on every render when a client is selected. No memoization.
- **Chat**: Fetches ALL maids on every match query (`select("*")`).

### Technical Limitations
- **No Authentication**: Completely open. Anyone can read/write/delete all data. RLS policies are `true` for anon.
- **No Offline Support**: No service worker, no local caching.
- **localStorage for Templates**: PDF template config is device-local, not synced.
- **No Error Boundaries**: Unhandled promise rejections could crash the app.
- **No Realtime**: Despite Supabase support, no realtime subscriptions. Data requires page refresh to update across tabs/users.
- **Mobile**: Bottom nav shows only 5 of 7 items. Upload and Settings are hidden on mobile (only accessible via sidebar on desktop).

