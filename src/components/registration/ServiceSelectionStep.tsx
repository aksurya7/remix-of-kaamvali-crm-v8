import { ServiceType, SERVICE_LABELS, SERVICE_ICONS } from "@/types/maid";
import { cn } from "@/lib/utils";

interface ServiceSelectionStepProps {
  selected: ServiceType[];
  onChange: (services: ServiceType[]) => void;
}

const ALL_SERVICES: ServiceType[] = [
  "house_maid", "cook", "babysitter", "elder_care",
  "patient_care", "japa_maid", "housekeeping",
];

export default function ServiceSelectionStep({ selected, onChange }: ServiceSelectionStepProps) {
  const toggle = (s: ServiceType) => {
    const updated = selected.includes(s) ? selected.filter((x) => x !== s) : [...selected, s];
    onChange(updated);
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Select one or more services this maid can provide:</p>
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
