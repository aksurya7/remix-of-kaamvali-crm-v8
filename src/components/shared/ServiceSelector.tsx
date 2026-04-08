import { useServiceCategories } from "@/hooks/useServiceCategories";
import { cn } from "@/lib/utils";

interface ServiceSelectorProps {
  selected: string[];
  onChange: (services: string[]) => void;
  variant?: "cards" | "badges";
  label?: string;
  singleSelect?: boolean;
}

export default function ServiceSelector({ selected, onChange, variant = "cards", label, singleSelect = false }: ServiceSelectorProps) {
  const { categories, iconMap, labelMap } = useServiceCategories();

  const toggle = (key: string) => {
    if (singleSelect) {
      onChange(selected.includes(key) ? [] : [key]);
    } else {
      const updated = selected.includes(key) ? selected.filter((x) => x !== key) : [...selected, key];
      onChange(updated);
    }
  };

  if (variant === "badges") {
    return (
      <div className="space-y-1.5">
        {label && <p className="text-sm font-medium">{label}</p>}
        <div className="flex flex-wrap gap-2">
          {categories.map((svc) => (
            <button
              key={svc.key}
              type="button"
              onClick={() => toggle(svc.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                selected.includes(svc.key)
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary/40"
              )}
            >
              <span>{svc.icon}</span>
              <span>{svc.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {label && <p className="text-sm text-muted-foreground">{label}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {categories.map((svc) => (
          <button
            key={svc.key}
            type="button"
            onClick={() => toggle(svc.key)}
            className={cn(
              "flex flex-col items-center gap-2 rounded-xl border-2 p-4 text-center transition-all",
              selected.includes(svc.key)
                ? "border-primary bg-primary/10 shadow-sm"
                : "border-border bg-card hover:border-primary/40"
            )}
          >
            <span className="text-3xl">{svc.icon}</span>
            <span className="text-xs font-medium text-foreground">{svc.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
