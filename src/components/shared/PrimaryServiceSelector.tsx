import { useServiceCategories } from "@/hooks/useServiceCategories";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Star } from "lucide-react";

interface PrimaryServiceSelectorProps {
  services: string[];
  primaryService: string;
  onPrimaryChange: (service: string) => void;
}

export default function PrimaryServiceSelector({ services, primaryService, onPrimaryChange }: PrimaryServiceSelectorProps) {
  const { labelMap, iconMap } = useServiceCategories();

  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium flex items-center gap-1">
        <Star className="h-3 w-3 text-amber-500" />
        Select Primary Service
      </Label>
      <div className="flex flex-wrap gap-2">
        {services.map((svc) => (
          <button
            key={svc}
            type="button"
            onClick={() => onPrimaryChange(svc)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              primaryService === svc
                ? "border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-600"
                : "border-border bg-card text-muted-foreground hover:border-amber-400"
            )}
          >
            {primaryService === svc && <Star className="h-3 w-3 fill-amber-500 text-amber-500" />}
            <span>{iconMap[svc]}</span>
            <span>{labelMap[svc] || svc}</span>
          </button>
        ))}
      </div>
      {!primaryService && (
        <p className="text-[10px] text-muted-foreground">Tap one to mark as primary</p>
      )}
    </div>
  );
}
