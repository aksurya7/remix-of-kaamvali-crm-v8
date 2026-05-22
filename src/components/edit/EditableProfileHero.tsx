// PHASE EDIT.2 — Canonical inline-editable hero for the maid profile.
// Visually preserves the original ProfileHero (photo + name + role + chips)
// but routes every field through InlineFieldEditor → canonical edit engine.
// No section reflow, no modal — exactly like the rest of the inline system.

import { MapPin, Star, IndianRupee, Calendar, Briefcase } from "lucide-react";
import InlineFieldEditor from "./InlineFieldEditor";
import type { EditorFieldConfig } from "@/lib/edit/sectionFieldConfigs";

interface Props {
  maid: any;
  onSaved?: (next: any) => void;
}

const heroConfigs: Record<string, EditorFieldConfig> = {
  name: { field: "name", label: "Name", input: "text",
    validate: (v) => (!v || !String(v).trim() ? "Name required" : null) },
  primary_service: { field: "primary_service", label: "Primary Service", input: "select", vocabSource: "service_categories" },
  experience_years: { field: "experience_years", label: "Experience (yrs)", input: "number" },
  address_area: { field: "address_area", label: "Area", input: "text" },
  salary_min: { field: "salary_min", label: "Salary Min (₹)", input: "number" },
  salary_max: { field: "salary_max", label: "Salary Max (₹)", input: "number" },
  available_now: { field: "available_now", label: "Available Now", input: "boolean" },
};

export default function EditableProfileHero({ maid, onSaved }: Props) {
  const initials = maid?.name ? String(maid.name).charAt(0).toUpperCase() : "?";
  const handleSaved = (field: string, value: any) => onSaved?.({ ...maid, [field]: value });

  return (
    <div className="rounded-lg overflow-hidden border border-border bg-gradient-to-r from-primary/10 to-primary/5">
      <div className="flex gap-4 p-4 sm:p-5">
        <div className="h-20 w-20 shrink-0 rounded-xl bg-primary/20 flex items-center justify-center text-3xl font-bold text-primary overflow-hidden">
          {maid?.photo_url ? (
            <img src={maid.photo_url} alt={maid.name} className="h-full w-full object-cover" />
          ) : (
            initials
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          {/* Name — full width, large */}
          <div className="-mx-2">
            <InlineFieldEditor
              entity="maid"
              sectionKey="hero"
              recordId={maid.id}
              value={maid.name}
              config={heroConfigs.name}
              reasonCategory="maid"
              onSaved={handleSaved}
            />
          </div>

          {/* Primary Service */}
          <div className="-mx-2 max-w-xs">
            <InlineFieldEditor
              entity="maid"
              sectionKey="hero"
              recordId={maid.id}
              value={maid.primary_service}
              config={heroConfigs.primary_service}
              reasonCategory="maid"
              onSaved={handleSaved}
            />
          </div>

          {/* Chip row — experience / area / salary / availability */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-3 gap-y-1 pt-1">
            <HeroChip icon={<Star className="h-3.5 w-3.5" />}>
              <InlineFieldEditor
                entity="maid"
                sectionKey="hero"
                recordId={maid.id}
                value={maid.experience_years}
                config={heroConfigs.experience_years}
                reasonCategory="maid"
                onSaved={handleSaved}
              />
            </HeroChip>

            <HeroChip icon={<MapPin className="h-3.5 w-3.5" />}>
              <InlineFieldEditor
                entity="maid"
                sectionKey="hero"
                recordId={maid.id}
                value={maid.address_area}
                config={heroConfigs.address_area}
                reasonCategory="maid"
                onSaved={handleSaved}
              />
            </HeroChip>

            <HeroChip icon={<IndianRupee className="h-3.5 w-3.5" />}>
              <div className="grid grid-cols-2 gap-1">
                <InlineFieldEditor
                  entity="maid"
                  sectionKey="hero"
                  recordId={maid.id}
                  value={maid.salary_min}
                  config={heroConfigs.salary_min}
                  reasonCategory="maid"
                  onSaved={handleSaved}
                />
                <InlineFieldEditor
                  entity="maid"
                  sectionKey="hero"
                  recordId={maid.id}
                  value={maid.salary_max}
                  config={heroConfigs.salary_max}
                  reasonCategory="maid"
                  onSaved={handleSaved}
                />
              </div>
            </HeroChip>

            <HeroChip icon={<Calendar className="h-3.5 w-3.5" />}>
              <InlineFieldEditor
                entity="maid"
                sectionKey="hero"
                recordId={maid.id}
                value={maid.available_now}
                config={heroConfigs.available_now}
                reasonCategory="maid"
                onSaved={handleSaved}
              />
            </HeroChip>
          </div>
        </div>
      </div>
    </div>
  );
}

function HeroChip({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-1.5 min-w-0">
      <span className="text-muted-foreground mt-3 shrink-0">{icon}</span>
      <div className="flex-1 min-w-0 -mx-1">{children}</div>
    </div>
  );
}
