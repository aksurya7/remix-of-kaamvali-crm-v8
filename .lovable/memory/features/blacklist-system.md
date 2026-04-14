---
name: Blacklist system
description: Admin-only blacklist for clients and maids with warning popups, match engine exclusion, and list filters
type: feature
---
Clients and maids can be blacklisted via BlacklistDialog (reason + notes). Only admin can blacklist/unblacklist.
- DB fields: is_blacklisted, blacklist_reason, blacklist_notes, blacklisted_at, blacklisted_by on both tables
- Red 🚫 badge on profiles and list cards
- Warning popup (BlacklistWarningDialog) on profile open
- Excluded from MatchEngine (excludeBlacklisted setting) and useSuggestedMatches
- Filter in MaidList and Clients: "Blacklisted Only" / "Exclude Blacklisted"
- Components: src/components/shared/BlacklistDialog.tsx, BlacklistWarningDialog.tsx
