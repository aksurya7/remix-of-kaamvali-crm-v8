import { Badge } from "@/components/ui/badge";
import { useServiceCategories } from "@/hooks/useServiceCategories";

interface Props {
  selected: string[];
  onChange: (services: string[]) => void;
}

export default function ServiceQuickFilter({ selected, onChange }: Props) {
  const { categories, labelMap, iconMap } = useServiceCategories();

  const toggle = (key: string) => {
    onChange(selected.includes(key) ? selected.filter((s) => s !== key) : [...selected, key]);
  };

  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">Services (select multiple)</p>
      <div className="flex flex-wrap gap-2">
        <Badge variant={selected.length === 0 ? "default" : "outline"} className="cursor-pointer" onClick={() => onChange([])}>
          All
        </Badge>
        {categories.map((svc) => (
          <Badge key={svc.key} variant={selected.includes(svc.key) ? "default" : "outline"} className="cursor-pointer" onClick={() => toggle(svc.key)}>
            {svc.icon} {svc.label}
          </Badge>
        ))}
      </div>
    </div>
  );
}
