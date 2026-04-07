

# Plan: Inline Requirements Inside Each Client Card

## What Changes

Move the `ClientRequirements` module from the hidden "Client Profile" tab into each client card in the list view as an expandable/collapsible section.

## Implementation

### 1. Add expandable requirements to each client card

**File**: `src/pages/Clients.tsx`

- Add state: `expandedClientId` (string | null) to track which client card has requirements expanded
- After the existing card content (line ~718), add a collapsible section:
  - A toggle button row at the bottom of each card: "📋 Requirements (N)" — click to expand/collapse
  - When expanded, render `<ClientRequirements clientId={client.id} />` inline below the card info
- Remove the separate "Client Profile" tab (`TabsTrigger value="detail"` and its `TabsContent`) since requirements now live inline
- Keep the "View" button but repurpose it to just expand/collapse the requirements section (or remove it if redundant)

### 2. Show requirement count on each card

- Fetch requirement counts for all visible clients in one query (batch), or let `ClientRequirements` handle its own loading (simpler, already does this)
- Add a small badge/chip showing count next to the expand button

### 3. Clean up the detail tab

- Remove the `detail` tab trigger and content (lines ~595, ~965-1054)
- Move client profile info (phone, email, location, preferences, pipeline) into the card's expanded section OR into the Edit dialog (already has all fields)
- The Revenue and Activity sub-tabs can also move into the expanded section as small tabs within each card

### Files to Edit

| File | Changes |
|------|---------|
| `src/pages/Clients.tsx` | Add `expandedClientId` state, render `ClientRequirements` inside each card as collapsible, remove `detail` tab |

