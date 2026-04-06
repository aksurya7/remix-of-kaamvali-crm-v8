

# Kaamvali.com — 4 PPTX Presentations Plan

## Approach

1. **Capture real screenshots** from the live app (Dashboard, Registration, Maid List, Clients, Chat, Admin Settings, Profile) using browser tools
2. **Generate 4 .pptx files** using pptxgenjs with embedded screenshots
3. **QA each** via LibreOffice PDF conversion + visual inspection

## Design System (All Decks)

- **Palette**: Deep teal `#028090` primary, seafoam `#00A896` secondary, white/light gray backgrounds, dark charcoal `#2D3436` text
- **Fonts**: Arial Black (titles), Arial (body)
- **Layout**: Modern SaaS style — large screenshots, icon callouts, minimal text per slide

## Deck 1: Short Overview (~8 slides)

| Slide | Content |
|-------|---------|
| 1 | Title — "Kaamvali.com CRM" tagline + logo concept |
| 2 | Problem Statement — manual maid placement pain points |
| 3 | Solution — what Kaamvali does (3 icon columns) |
| 4 | Dashboard screenshot + key metrics callout |
| 5 | Core Flow — Register → Match → Place (3-step visual) |
| 6 | Smart Matching screenshot + explanation |
| 7 | Key Features grid (6 items with icons) |
| 8 | Contact / Next Steps |

## Deck 2: Internal Team (~12 slides)

| Slide | Content |
|-------|---------|
| 1 | Title — "Kaamvali.com Team Guide" |
| 2 | System Overview — what each role does |
| 3 | Maid Registration walkthrough + screenshot |
| 4 | Client Data Collection + screenshot |
| 5 | Lead Pipeline stages (Fresh → Won/Lost) |
| 6 | Smart Matching — how to use + screenshot |
| 7 | Chat Assistant — action dropdown guide + screenshot |
| 8 | WhatsApp sharing workflow |
| 9 | Activity Logs — what gets tracked |
| 10 | Role permissions table (Admin/Manager/Caller) |
| 11 | Admin Settings overview + screenshot |
| 12 | Do's and Don'ts for callers |

## Deck 3: Investor Pitch (~10 slides)

| Slide | Content |
|-------|---------|
| 1 | Title — bold company name + one-liner |
| 2 | Problem — $X billion domestic help market, fragmented |
| 3 | Solution — tech-enabled placement platform |
| 4 | Product Demo — Dashboard screenshot + highlights |
| 5 | How It Works — 3-step flow |
| 6 | AI Matching + Chat screenshot |
| 7 | Business Model — fees, contracts, pipeline |
| 8 | Traction / Metrics — registrations, placements |
| 9 | Competitive Advantage — 4 differentiators |
| 10 | Ask / Contact |

## Deck 4: Master Presentation (~20 slides)

Comprehensive walkthrough covering every module: Dashboard analytics, Registration (5-step wizard), Maid database + filters, Client management + lead qualification, Pipeline stages, Contract management, Matching engine, Chat assistant, WhatsApp integration, PDF profiles, Public sharing, Admin controls, Activity logs, Role-based access. Each with real screenshots.

## Execution Steps

1. Take 8-10 screenshots from the live preview app
2. Generate all 4 PPTX files using a Node.js script with pptxgenjs
3. Embed screenshots as base64
4. Convert to PDF → images for QA
5. Fix issues and re-verify
6. Deliver 4 files to `/mnt/documents/`

**Output files:**
- `kaamvali_overview.pptx`
- `kaamvali_team_guide.pptx`
- `kaamvali_investor_pitch.pptx`
- `kaamvali_master_presentation.pptx`

