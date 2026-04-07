import { ServiceType, SERVICE_LABELS, SERVICE_ICONS } from "@/types/maid";
import { cn } from "@/lib/utils";

const ALL_SERVICES: ServiceType[] = [
  "house_maid", "cook", "babysitter", "elder_care",
  "patient_care", "japa_maid", "housekeeping",
];

interface ServiceSelectorProps {
  selected: ServiceType[];
  onChange: (services: ServiceType[]) => void;
  variant?: "cards" | "badges";
  label?: string;
}

export default function ServiceSelector({ selected, onChange, variant = "cards", label }: ServiceSelectorProps) {
  const toggle = (s: ServiceType) => {
    const updated = selected.includes(s) ? selected.filter((x) => x !== s) : [...selected, s];
    onChange(updated);
  };

  if (variant === "badges") {
    return (
      <div className="space-y-1.5">
        {label && <p className="text-sm font-medium">{label}</p>}
        <div className="flex flex-wrap gap-2">
          {ALL_SERVICES.map((service) => (
            <button
              key={service}
              type="button"
              onClick={() => toggle(service)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                selected.includes(service)
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-primary/40"
              )}
            >
              <span>{SERVICE_ICONS[service]}</span>
              <span>{SERVICE_LABELS[service]}</span>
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
        {ALL_SERVICES.map((service) => (
          <button
            key={service}
            type="button"
            onClick={() => toggle(service)}
            className={cn(
              "flex flex-col items-center gap-2 rounded-xl border-2 p-4 text-center transition-all",
              selected.includes(service)
                ? "border-primary bg-primary/10 shadow-sm"
                : "border-border bg-card hover:border-primary/40"
            )}
          >
            <span className="text-3xl">{SERVICE_ICONS[service]}</span>
            <span className="text-xs font-medium text-foreground">{SERVICE_LABELS[service]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
