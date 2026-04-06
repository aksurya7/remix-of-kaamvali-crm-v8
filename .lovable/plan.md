

# WhatsApp Integration Enhancement — Honest Technical Assessment & Plan

## Important Limitation

**WhatsApp Web QR-based automation (web.whatsapp.com session hijacking) is not possible** in a browser-based React app. Libraries like `whatsapp-web.js` require a Node.js server with Puppeteer/Chromium running 24/7 — this cannot run in Supabase Edge Functions or client-side code. Additionally, WhatsApp actively blocks unofficial automation and can permanently ban accounts.

## What We CAN Build (Realistic & Effective)

### Approach: Hybrid System

| Method | Use Case | How |
|--------|----------|-----|
| **wa.me links** | Single messages from profiles | Already built — enhance with message preview/edit |
| **Bulk Campaign via wa.me** | Send to multiple contacts sequentially | Open wa.me tabs one-by-one with delay, user clicks "Send" in each |
| **WhatsApp Business API** | Fully automated sending (optional) | Via Twilio connector — requires business account |

---

## Plan

### 1. Message Templates System
- Create `whatsapp_templates` table (name, body with `{{variables}}`, category)
- Admin UI in Settings to create/edit/delete templates
- Variable support: `{{name}}`, `{{maid_id}}`, `{{location}}`, `{{services}}`, `{{salary}}`

### 2. Single Message Enhancement
- Add "Send WhatsApp" button on Maid & Client profiles
- Opens a **message preview dialog** with:
  - Template selector dropdown
  - Editable message textarea with variable auto-fill
  - Preview of final message
  - "Send via WhatsApp" button → opens wa.me link

### 3. Bulk Campaign System
- **Selection UI**: Checkboxes on MaidList and Clients pages for multi-select
- **Campaign Dialog**:
  - Shows selected recipients count
  - Template picker + custom message option
  - Variable preview per recipient
  - Daily limit warning display
- **Sequential Sending**:
  - Opens wa.me links one-by-one with 5-8 second configurable delay
  - User confirms each send in WhatsApp (safer than automation)
  - Progress bar: "5/50 sent" with Sent/Pending/Skipped status
  - Pause/Resume/Cancel controls
- **Safety**: Daily limit setting in Admin, warning banners

### 4. Message Log System
- Create `message_logs` table (sender, recipient_name, recipient_phone, message, status, template_used, campaign_id, created_at)
- Log every message attempt with status tracking
- Admin view: filterable by date, status, sender
- Campaign summary view with stats

### 5. WhatsApp Business API (Optional Upgrade Path)
- Add Twilio connector option in Settings
- If connected, enable true automated sending (no manual confirm needed)
- Same campaign UI, but sends automatically via API
- Keep both modes available as toggle

### Database Changes
- New table: `whatsapp_templates` (id, name, body, category, created_at)
- New table: `message_logs` (id, campaign_id, sender, recipient_name, recipient_phone, message_body, status, template_id, created_at)
- New column in `company_settings`: `daily_whatsapp_limit` (default 50)

### Files to Create/Edit
- `src/components/WhatsAppMessageDialog.tsx` — message preview + template selector
- `src/components/BulkCampaignDialog.tsx` — bulk selection + sequential sending UI
- `src/pages/MessageLogs.tsx` — admin log viewer with filters
- `src/lib/whatsappUtils.ts` — extend with template variable replacement
- `src/pages/MaidList.tsx` — add multi-select checkboxes + campaign button
- `src/pages/Clients.tsx` — add multi-select checkboxes + campaign button
- `src/pages/AdminSettings.tsx` — add templates manager + daily limit setting

