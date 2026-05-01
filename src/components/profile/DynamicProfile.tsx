import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useProfileConfig } from "@/hooks/useProfileConfig";
import { resolveField, shapeOf } from "@/lib/profileFieldResolver";
import { isCouple } from "@/lib/coupleDisplay";
import ProfileHero from "./ProfileHero";
import CoupleCard from "./CoupleCard";
import SkillGroups from "./SkillGroups";
import KVBlock from "./KVBlock";
import DocumentList from "./DocumentList";

interface DynamicProfileProps {
  entity: any;
  entityType: "maid" | "client";
  viewer?: "internal" | "client";
  canDownloadDocs?: boolean;
}

/**
 * Renders an entity profile using:
 *  - profile_sections / profile_fields config (admin-controlled)
 *  - resolveField + shapeOf for value transformation
 *  - reusable sub-components per shape
 */
export default function DynamicProfile({
  entity,
  entityType,
  viewer = "internal",
  canDownloadDocs = true,
}: DynamicProfileProps) {
  const { sections, loading } = useProfileConfig(entityType, viewer);

  if (loading) return <div className="text-sm text-muted-foreground p-4">Loading profile…</div>;
  if (!entity) return null;

  const couple = entityType === "maid" && isCouple(entity);

  // Hero is always rendered first; we skip the config "hero" section so it doesn't double.
  const renderable = sections.filter((s) => s.section_key !== "hero");

  return (
    <div className="space-y-3">
      {/* HERO */}
      <Card className="overflow-hidden">
        <ProfileHero entity={entity} viewer={viewer} entityType={entityType} />
      </Card>

      {/* COUPLE MINI CARDS */}
      {couple && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <h3 className="text-xs font-semibold text-primary uppercase tracking-wide">Couple</h3>
            <CoupleCard
              a={{ name: entity.name, age: entity.age, role: entity.primary_service }}
              b={{ name: entity.partner_name, age: entity.partner_age, role: entity.partner_primary_service || "Partner" }}
            />
          </CardContent>
        </Card>
      )}

      {/* DYNAMIC SECTIONS */}
      {renderable.map((section) => {
        // Resolve all fields up-front to know if section has any content
        const resolved = section.fields.map((f) => ({ field: f, value: resolveField(entity, f.field_key) }));
        const visible = resolved.filter((r) => shapeOf(r.value) !== "empty");
        if (!visible.length) return null;

        // Documents section additional gating
        if (section.section_key === "documents" && viewer === "client") {
          const allowed = visible.filter((r) => r.field.is_visible_client);
          if (!allowed.length) return null;
        }

        return (
          <Card key={section.id}>
            <CardContent className="p-4 space-y-3">
              <h3 className="text-xs font-semibold text-primary uppercase tracking-wide">{section.label}</h3>

              {/* Group scalars/lists into a KV grid; render groups/kv/items inline */}
              <SectionBody items={visible} canDownload={canDownloadDocs} />
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function SectionBody({
  items,
  canDownload,
}: {
  items: Array<{ field: any; value: any }>;
  canDownload: boolean;
}) {
  const scalarKV: Array<{ label: string; value: string }> = [];
  const blocks: React.ReactNode[] = [];

  items.forEach(({ field, value }, idx) => {
    const shape = shapeOf(value);
    switch (shape) {
      case "groups":
        blocks.push(<SkillGroups key={`g-${idx}`} groups={(value as any).groups} />);
        break;
      case "kv":
        blocks.push(<KVBlock key={`k-${idx}`} items={(value as any).kv} />);
        break;
      case "items":
        blocks.push(<DocumentList key={`d-${idx}`} items={(value as any).items} canDownload={canDownload} />);
        break;
      case "list": {
        const arr = value as string[];
        if (field.display_type === "chip") {
          blocks.push(
            <div key={`l-${idx}`}>
              <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">{field.label}</div>
              <div className="flex flex-wrap gap-1.5">
                {arr.map((v) => (
                  <Badge key={v} variant="secondary" className="text-[11px] font-normal">{v}</Badge>
                ))}
              </div>
            </div>
          );
        } else {
          scalarKV.push({ label: field.label, value: arr.join(", ") });
        }
        break;
      }
      case "scalar":
        scalarKV.push({ label: field.label, value: String(value) });
        break;
    }
  });

  return (
    <div className="space-y-3">
      {scalarKV.length > 0 && <KVBlock items={scalarKV} columns={3} />}
      {blocks}
    </div>
  );
}
