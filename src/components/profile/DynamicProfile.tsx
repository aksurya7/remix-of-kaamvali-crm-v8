import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useProfileConfig } from "@/hooks/useProfileConfig";
import { resolveField, shapeOf } from "@/lib/profileFieldResolver";
import { isCouple } from "@/lib/coupleDisplay";
import { useSkills } from "@/hooks/useSkills";
import ProfileHero from "./ProfileHero";
import ClientHero from "./ClientHero";
import CoupleCard from "./CoupleCard";
import SkillGroups from "./SkillGroups";
import KVBlock from "./KVBlock";
import ClientKVBlock from "./ClientKVBlock";
import DocumentList from "./DocumentList";

interface DynamicProfileProps {
  entity: any;
  entityType: "maid" | "client";
  viewer?: "internal" | "client";
  canDownloadDocs?: boolean;
  /** Brand color (hex/CSS) sourced from company_settings.primary_color — used for client view accents. */
  brandColor?: string;
  /** Section keys to suppress (e.g. when a canonical SectionEditor renders them externally). */
  excludeSections?: string[];
}

export default function DynamicProfile({
  entity,
  entityType,
  viewer = "internal",
  canDownloadDocs = true,
  brandColor,
  excludeSections,
}: DynamicProfileProps) {
  const { sections, loading } = useProfileConfig(entityType, viewer);
  const { dbSkills } = useSkills();

  const masterSkillsByService = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const s of dbSkills) {
      if (!s.is_active) continue;
      (map[s.service_type] ||= []).push(s.name);
    }
    return map;
  }, [dbSkills]);

  if (loading) return <div className="text-sm text-muted-foreground p-4">Loading profile…</div>;
  if (!entity) return null;

  const couple = entityType === "maid" && isCouple(entity);
  const excluded = new Set([...(excludeSections || []), "hero"]);
  const renderable = sections.filter((s) => !excluded.has(s.section_key));

  // CLIENT viewer → light-themed, premium, separate cards per section
  if (viewer === "client") {
    const accent = brandColor || "#1e2a4a";
    return (
      <div
        className="space-y-3 text-neutral-900"
        style={{ ["--brand" as any]: accent }}
      >
        <Card className="overflow-hidden bg-white border-neutral-200 shadow-sm">
          <ClientHero entity={entity} entityType={entityType} brandColor={accent} />
        </Card>

        {couple && (
          <Card className="overflow-hidden bg-white border-neutral-200 shadow-sm">
            <ClientCardSection label="Couple" accent={accent}>
              <CoupleCard
                a={{ name: entity.name, age: entity.age, role: entity.primary_service }}
                b={{ name: entity.partner_name, age: entity.partner_age, role: entity.partner_primary_service || "Partner" }}
              />
            </ClientCardSection>
          </Card>
        )}

        {renderable.map((section) => {
          const resolved = section.fields.map((f) => ({
            field: f,
            value: resolveField(entity, f.field_key, { masterSkillsByService }),
          }));
          const visible = resolved.filter((r) => shapeOf(r.value) !== "empty");
          if (!visible.length) return null;

          if (section.section_key === "documents") {
            const allowed = visible.filter((r) => r.field.is_visible_client);
            if (!allowed.length) return null;
          }

          // Skills section: omit the outer "Skills" heading — service titles serve as headings
          const isSkills = section.section_key === "skills";

          return (
            <Card key={section.id} className="overflow-hidden bg-white border-neutral-200 shadow-sm">
              <ClientCardSection label={isSkills ? undefined : section.label} accent={accent}>
                <SectionBody
                  items={visible}
                  canDownload={canDownloadDocs}
                  viewer={viewer}
                  accent={accent}
                />
              </ClientCardSection>
            </Card>
          );
        })}
      </div>
    );
  }

  // INTERNAL viewer → dense single card with dividers (existing layout)
  return (
    <Card className="overflow-hidden">
      <ProfileHero entity={entity} viewer={viewer} entityType={entityType} />

      {couple && (
        <Section label="Couple">
          <CoupleCard
            a={{ name: entity.name, age: entity.age, role: entity.primary_service }}
            b={{ name: entity.partner_name, age: entity.partner_age, role: entity.partner_primary_service || "Partner" }}
          />
        </Section>
      )}

      {renderable.map((section) => {
        const resolved = section.fields.map((f) => ({
          field: f,
          value: resolveField(entity, f.field_key, { masterSkillsByService }),
        }));
        const visible = resolved.filter((r) => shapeOf(r.value) !== "empty");
        if (!visible.length) return null;

        return (
          <Section key={section.id} label={section.label}>
            <SectionBody items={visible} canDownload={canDownloadDocs} viewer={viewer} />
          </Section>
        );
      })}
    </Card>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="px-5 py-4 border-t border-border/60">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-primary/90 mb-3">
        {label}
      </h3>
      {children}
    </section>
  );
}

function ClientCardSection({
  label,
  accent,
  children,
}: {
  label?: string;
  accent: string;
  children: React.ReactNode;
}) {
  return (
    <section className="px-4 py-4 sm:px-5 sm:py-5">
      {label && (
        <h3 className="text-base font-semibold mb-3" style={{ color: accent }}>
          {label}
        </h3>
      )}
      {children}
    </section>
  );
}

function SectionBody({
  items,
  canDownload,
  viewer = "internal",
  accent,
}: {
  items: Array<{ field: any; value: any }>;
  canDownload: boolean;
  viewer?: "internal" | "client";
  accent?: string;
}) {
  const scalarKV: Array<{ label: string; value: string }> = [];
  const blocks: React.ReactNode[] = [];

  items.forEach(({ field, value }, idx) => {
    const shape = shapeOf(value);
    switch (shape) {
      case "groups":
        blocks.push(<SkillGroups key={`g-${idx}`} groups={(value as any).groups} viewer={viewer} accent={accent} />);
        break;
      case "coupleSkills":
        blocks.push(<SkillGroups key={`cs-${idx}`} coupleSkills={(value as any).coupleSkills} viewer={viewer} accent={accent} />);
        break;
      case "kv":
        blocks.push(
          viewer === "client"
            ? <ClientKVBlock key={`k-${idx}`} items={(value as any).kv} />
            : <KVBlock key={`k-${idx}`} items={(value as any).kv} />
        );
        break;
      case "items":
        blocks.push(<DocumentList key={`d-${idx}`} items={(value as any).items} canDownload={canDownload} />);
        break;
      case "list": {
        const arr = value as string[];
        if (field.display_type === "chip") {
          blocks.push(
            <div key={`l-${idx}`}>
              <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1.5">{field.label}</div>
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
    <div className="space-y-5">
      {scalarKV.length > 0 && (
        viewer === "client"
          ? <ClientKVBlock items={scalarKV} />
          : <KVBlock items={scalarKV} columns={3} />
      )}
      {blocks}
    </div>
  );
}
