// PHASE EDIT.1A — Section editor (inline mode)
// Renders a stable read-mode grid identical to the legacy KV layout.
// Each field exposes a per-field inline editor (pencil → input → save).
// There is no longer a section-wide edit mode; layout never shifts.

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { getSectionConfig } from "@/lib/edit/sectionFieldConfigs";
import type { CanonicalEntity } from "@/lib/edit/editEngine";
import InlineFieldEditor from "./InlineFieldEditor";
import { Badge } from "@/components/ui/badge";

interface Props {
  entity: CanonicalEntity & ("maid" | "client");
  sectionKey: string;
  recordId: string;
  record: Record<string, any>;
  onSaved?: (next: Record<string, any>) => void;
}

export default function SectionEditor({ entity, sectionKey, recordId, record, onSaved }: Props) {
  const config = getSectionConfig(entity, sectionKey);
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const dirtyCount = Object.values(dirty).filter(Boolean).length;

  if (!config) {
    return (
      <Card><CardContent className="p-4 text-xs text-muted-foreground">
        No editor configured for {entity}/{sectionKey}
      </CardContent></Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4 sm:p-5 space-y-4">
        <header className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-primary">{config.title}</h3>
            {config.description && (
              <p className="text-[11px] text-muted-foreground mt-0.5">{config.description}</p>
            )}
          </div>
          {dirtyCount > 0 && (
            <Badge variant="outline" className="text-[10px]">
              {dirtyCount} editing
            </Badge>
          )}
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
          {config.fields.map((f) => (
            <InlineFieldEditor
              key={f.field}
              entity={entity}
              sectionKey={config.sectionKey}
              recordId={recordId}
              value={record?.[f.field]}
              config={f}
              reasonCategory={entity}
              onSaved={(field, newValue) => onSaved?.({ ...record, [field]: newValue })}
              onDirtyChange={(field, isDirty) =>
                setDirty((prev) => (prev[field] === isDirty ? prev : { ...prev, [field]: isDirty }))
              }
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
