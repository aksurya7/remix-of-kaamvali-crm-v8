# Project Memory

## Core
Dark professional CRM theme. Primary orange #f97316. Semantic tokens only.
Supabase via Lovable Cloud. RLS on all tables.
No functionality changes without explicit request. Locked features.
All forms: unified architecture, same components for create + edit.
Service-first hierarchical data model. DB-driven global modules.
DEV_BYPASS_AUTH = true in ProtectedRoute.tsx and Login.tsx for development.

## Memories
- [Color tokens & theme](mem://style/theme) — Semantic color system, status colors, priority colors
- [Layout design](mem://style/layout-design) — High-density structural layout, minimize scrolling
- [Tech stack](mem://tech/stack) — React 18, TypeScript, Tailwind, shadcn/ui, Supabase
- [Dev mode](mem://tech/dev-mode) — DEV_BYPASS_AUTH bypass in ProtectedRoute and Login
- [Global data system](mem://tech/global-data-system) — Centralized service-first hierarchical modules
- [Component architecture](mem://tech/component-architecture) — Unified shared components
- [Privacy](mem://tech/privacy) — Blocks search engine crawling via robots.txt
- [Domain](mem://project/domain) — kaamvali.com, Mumbai market, unique ID systems
- [System reference](mem://project/system-reference) — Master doc at docs/KAAMVALI_CRM_MASTER.md
- [Documentation](mem://project/documentation) — Master prompt documentation
- [Form architecture](mem://project/form-architecture-preference) — Unified create/edit forms
- [Prompt strategy](mem://collaboration/prompt-strategy) — Standardized prompt format
- [Auth security](mem://auth/security) — 24-hour auto-logout, session management
- [User management](mem://auth/user-management) — Pending status, admin approval required
- [Role permissions](mem://auth/role-permissions) — RBAC: Admin, Manager Head, Manager, Caller
- [Functionality lock](mem://constraints/functionality-lock) — No modifications without explicit request
- [Client management](mem://features/client-management) — Full-page profile, streamlined directory
- [Maid management](mem://features/maid-management) — Three-section profiles, assignment tracking
- [Pipeline management](mem://features/pipeline-management) — Requirement-level pipeline tracking
- [Match engine](mem://features/match-engine) — Hybrid hard filters + weighted soft scoring
- [Contract management](mem://features/contract-management) — Deal-based contracts, automated lifecycle
- [Task automation](mem://features/task-automation) — Auto rules + manual tasks, reminders, calendar
- [Genie AI system](mem://features/genie-system) — AI assistant with tool calling, NLU, action proposals
- [Analytics dashboard](mem://features/analytics-dashboard) — Multi-tab dashboard, stat cards
- [Registration flow](mem://features/registration-flow) — Wizard steps, DB-driven modules
- [Maid registration 5-step](mem://features/maid-registration-5-step) — Caller-first 5-step maid wizard with availability + current salary
- [Global explorer](mem://features/global-explorer) — Master data hub with condition builder
- [Filtering system](mem://features/filtering-system) — Advanced condition builder
- [Assignment tracking](mem://features/assignment-tracking) — Profile share pipeline
- [Replacement management](mem://features/replacement-management) — Maid lifecycle management
- [Data safety](mem://features/data-safety) — Soft delete, 90-day trash bin
- [Profile completion](mem://features/profile-completion) — Progress indicators
- [Dynamic skills](mem://features/dynamic-skills) — Admin-managed hierarchical skills
- [Admin management](mem://features/admin-management) — Global modules CRUD
- [Public sharing](mem://features/public-sharing) — Mobile-first public maid profiles
- [Lead source tracking](mem://features/lead-source-tracking) — Structured lead categorization
- [PDF profiles](mem://features/pdf-profiles) — HTML template builder, 30+ variables
- [Revenue tracking](mem://features/revenue-tracking) — Admin-only financial module
- [Audit system](mem://features/audit-system) — Mandatory change reasons
- [Internal documentation](mem://features/internal-documentation) — Admin settings guides
- [Selection mode](mem://features/selection-mode) — Bulk actions with selection toggle
- [WhatsApp integration](mem://features/whatsapp-integration) — Dual-mode API + wa.me
- [Automated presentations](mem://features/automated-presentations) — PPTX generation
- [Activity logging](mem://features/activity-logging) — Comprehensive action tracking
- [Data portability](mem://features/data-portability) — Excel export, role-based
- [Performance tracking](mem://features/performance-tracking) — Maid registrations by caller
- [Notifications](mem://features/notifications) — Multi-channel alerts
- [Bulk data import](mem://features/bulk-data-import) — CSV import with validation
- [Couple worker module](mem://features/couple-worker-module) — Worker type (single/couple), partner details, match priority
- [Form Pack Phase 1](mem://features/form-pack-phase-1) — DB-driven salary presets, lead sources, marital status, DOB+age, section-edit dialogs
- [Blacklist system](mem://features/blacklist-system) — Admin-only blacklist with warnings, match exclusion, list filters
