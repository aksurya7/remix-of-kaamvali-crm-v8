// Phase Foundation.1 — Visual markers for system/locked/default vocabulary rows.
// Used by every Admin → Global Modules manager so users can distinguish
// platform-shipped core values from organization-added customizations.

import { Lock, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface SystemFlags {
  is_system?: boolean;
  is_locked?: boolean;
  is_default?: boolean;
}

export function SystemFlagBadges({ row }: { row: SystemFlags }) {
  if (!row.is_system && !row.is_default) return null;
  return (
    <div className="inline-flex items-center gap-1">
      {row.is_system && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="secondary" className="h-5 gap-1 px-1.5 text-[9px] font-medium">
              <Lock className="h-2.5 w-2.5" /> Core
            </Badge>
          </TooltipTrigger>
          <TooltipContent>Platform-shipped value. Cannot be deleted.</TooltipContent>
        </Tooltip>
      )}
      {row.is_default && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Star className="h-3 w-3 fill-primary text-primary" />
          </TooltipTrigger>
          <TooltipContent>Default value (auto-selected in new forms)</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}

export function isProtectedDelete(row: SystemFlags) {
  return !!row.is_system;
}

export function isProtectedRename(row: SystemFlags) {
  return !!row.is_locked;
}
