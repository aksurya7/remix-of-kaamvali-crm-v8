import { Badge } from "@/components/ui/badge";

const ICONS: Record<string, string> = {
  "House Maid": "🧹",
  "Cook": "👨‍🍳",
  "Babysitter": "👶",
  "Patient Care": "🩺",
  "Cleaning": "🧹",
  "Cooking": "👨‍🍳",
  "Baby Care": "👶",
};

export default function SkillGroups({ groups }: { groups: Record<string, string[]> }) {
  const entries = Object.entries(groups).filter(([, v]) => Array.isArray(v) && v.length);
  if (!entries.length) return null;
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {entries.map(([cat, items]) => (
        <div key={cat} className="rounded-md border border-border p-3 bg-card/50">
          <div className="text-xs font-semibold text-primary mb-2 flex items-center gap-1.5">
            <span>{ICONS[cat] || "•"}</span>
            <span>{cat}</span>
            <span className="text-[10px] text-muted-foreground font-normal">({items.length})</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {items.map((s) => (
              <Badge key={s} variant="secondary" className="text-[11px] font-normal">
                {s}
              </Badge>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
