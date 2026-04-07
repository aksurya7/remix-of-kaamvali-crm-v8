

# Audit & Fix Plan: UI Visibility, Branding, Public Profile, PDF Templates, Maid ID

## 1. Genie Icon — Theme-Adaptive Visibility

**Problem**: The floating Genie button uses an emoji `🧞` which doesn't adapt to theme colors.

**Fix** in `FloatingChatButton.tsx`:
- Replace the emoji with an SVG icon or use a text-based icon with `text-primary-foreground` class
- Since the button already uses `bg-gradient-to-br from-primary to-primary/80`, the emoji is on a colored background — the real fix is ensuring the icon contrasts. Replace `🧞` emoji with a Lucide `Sparkles` or `Bot` icon using `text-primary-foreground` class, which automatically adapts to light/dark primary colors.

## 2. Branding Logo — Fetch & Display Everywhere

**Problem**: `logo_url` is saved in `company_settings` and loaded in `AdminSettings.tsx`, but never rendered in the UI. The sidebar and header show hardcoded `🧹 kaamvali.com`.

**Fix**:
- **ThemeProvider.tsx**: Extend context to also expose `logoUrl` and `companyName` (fetch alongside `primary_color` from `company_settings`)
- **AppLayout.tsx**: Use `useTheme()` to get `logoUrl` and `companyName`. If `logoUrl` exists, render `<img>` instead of the `🧹` emoji. Replace hardcoded "kaamvali.com" with `companyName`.
- **Dashboard header**: Same — use dynamic company name
- **PublicMaidProfile.tsx**: Already fetches `settings.company_name` ✓, but no logo. Add `<img>` for `settings.logo_url` in the header.

## 3. Public Profile — Complete Fix

**Current state**: Has Call Now button with company phone ✓, but missing "Hire via WhatsApp" button and Maid ID display.

**Fix** in `PublicMaidProfile.tsx`:
- Add company logo in header (from `settings.logo_url`)
- Apply `primaryColor` from settings to header gradient/accent
- Add "Hire via WhatsApp" button that opens `wa.me/{companyPhone}?text=Hi, interested in hiring {maid.name}, Maid ID: {maidId}`
- Display the generated Maid ID on the profile card
- Confirm maid phone is never shown (already correct ✓)

## 4. Maid ID System — New Feature

**Current state**: No `maid_id` field exists. Only UUID `id` is used.

**Implementation**:
- **Database migration**: Add `maid_id TEXT UNIQUE` column to `maids` table
- **Auto-generation trigger**: Create a PostgreSQL function that generates IDs on INSERT:
  - Format: `{SERVICE_CODE}-{CITY_CODE}-{HOURS}-{INCREMENT}`
  - Example: `HM-MUM-24-001`
  - Service codes: HM (house_maid), CK (cook), BS (babysitter), EC (elder_care), PC (patient_care), JM (japa_maid), HK (housekeeping)
  - City code: First 3 letters of `work_area` uppercased
  - Hours: `work_hours` value
  - Increment: Sequential per prefix, zero-padded to 3 digits
- **Display**: Show `maid_id` on MaidProfile page, PublicMaidProfile, PDF generation, and WhatsApp share text
- **Backfill**: Run a one-time update to generate IDs for existing maids

## 5. HTML PDF Template Builder — New Admin Feature

**Current state**: `ProfileTemplateSettings.tsx` only has toggle switches for field visibility and T&C text. No custom HTML/CSS template support.

**Implementation**:
- Add a new card in `ProfileTemplateSettings.tsx`: "Custom HTML Template"
- Features:
  - Textarea for HTML/CSS input with a list of available variables: `{{name}}`, `{{maid_id}}`, `{{photo_url}}`, `{{age}}`, `{{location}}`, `{{skills}}`, `{{experience}}`, `{{salary}}`, `{{services}}`, `{{languages}}`, `{{work_type}}`, `{{work_hours}}`
  - "Save Template" button → stores in `company_settings` as `pdf_html_template` column
  - "Preview" button → renders HTML in an iframe with sample data, then converts to PDF
- **PDF generation**: In `pdfProfile.ts`, if an HTML template exists, use it instead of the jsPDF table approach. Render HTML → open in new window → trigger `window.print()` for PDF (browser-native, supports images and CSS)
- **Database**: Add `pdf_html_template TEXT` column to `company_settings`

## 6. Consistency Checks

- Remove hardcoded `COMPANY_PHONE = "8828648202"` from `MaidProfile.tsx` line 21 — fetch from `company_settings` instead
- Ensure `pdfProfile.ts` uses `maid_id` in the generated PDF
- Ensure `whatsappUtils.ts` `getMaidShareText` includes `maid_id`

---

## Database Migration

```sql
ALTER TABLE maids ADD COLUMN IF NOT EXISTS maid_id text UNIQUE;
ALTER TABLE company_settings ADD COLUMN IF NOT EXISTS pdf_html_template text;

CREATE OR REPLACE FUNCTION generate_maid_id()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  svc_code text;
  city_code text;
  hrs text;
  seq int;
  prefix text;
BEGIN
  svc_code := CASE (NEW.services[1])
    WHEN 'house_maid' THEN 'HM' WHEN 'cook' THEN 'CK'
    WHEN 'babysitter' THEN 'BS' WHEN 'elder_care' THEN 'EC'
    WHEN 'patient_care' THEN 'PC' WHEN 'japa_maid' THEN 'JM'
    WHEN 'housekeeping' THEN 'HK' ELSE 'XX' END;
  city_code := UPPER(LEFT(REGEXP_REPLACE(NEW.work_area, '[^a-zA-Z]', '', 'g'), 3));
  hrs := COALESCE(NEW.work_hours, '8');
  prefix := svc_code || '-' || city_code || '-' || hrs;
  SELECT COUNT(*) + 1 INTO seq FROM maids WHERE maid_id LIKE prefix || '-%';
  NEW.maid_id := prefix || '-' || LPAD(seq::text, 3, '0');
  RETURN NEW;
END; $$;

CREATE TRIGGER set_maid_id BEFORE INSERT ON maids
FOR EACH ROW WHEN (NEW.maid_id IS NULL) EXECUTE FUNCTION generate_maid_id();
```

## Files to Create/Edit

| File | Changes |
|------|---------|
| `src/components/layout/FloatingChatButton.tsx` | Replace emoji with Lucide icon + `text-primary-foreground` |
| `src/components/ThemeProvider.tsx` | Add `logoUrl`, `companyName` to context |
| `src/components/layout/AppLayout.tsx` | Render dynamic logo + company name from theme |
| `src/pages/PublicMaidProfile.tsx` | Add logo, theme color, WhatsApp hire button, maid ID display |
| `src/pages/MaidProfile.tsx` | Show maid_id, remove hardcoded phone, fetch company_phone from settings |
| `src/lib/pdfProfile.ts` | Include maid_id in PDF, add HTML template rendering path |
| `src/lib/whatsappUtils.ts` | Include maid_id in share text |
| `src/components/admin/ProfileTemplateSettings.tsx` | Add HTML template editor card with variable list + preview |
| Migration SQL | Add `maid_id` column + trigger, `pdf_html_template` column |

