import ServiceSelector from "@/components/shared/ServiceSelector";
import PrimaryServiceSelector from "@/components/shared/PrimaryServiceSelector";
import { ServiceType } from "@/types/maid";

interface ServiceSelectionStepProps {
  selected: ServiceType[];
  onChange: (services: ServiceType[]) => void;
  primaryService?: string;
  onPrimaryChange?: (service: string) => void;
}

export default function ServiceSelectionStep({ selected, onChange, primaryService, onPrimaryChange }: ServiceSelectionStepProps) {
  return (
    <div className="space-y-4">
      <ServiceSelector
        selected={selected}
        onChange={onChange}
        variant="cards"
        label="Select one or more services this maid can provide:"
      />
      {selected.length > 1 && onPrimaryChange && (
        <PrimaryServiceSelector
          services={selected}
          primaryService={primaryService || ""}
          onPrimaryChange={onPrimaryChange}
        />
      )}
    </div>
  );
}
