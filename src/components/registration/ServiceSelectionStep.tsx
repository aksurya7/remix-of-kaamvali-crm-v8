import ServiceSelector from "@/components/shared/ServiceSelector";
import { ServiceType } from "@/types/maid";

interface ServiceSelectionStepProps {
  selected: ServiceType[];
  onChange: (services: ServiceType[]) => void;
}

export default function ServiceSelectionStep({ selected, onChange }: ServiceSelectionStepProps) {
  return (
    <ServiceSelector
      selected={selected}
      onChange={onChange}
      variant="cards"
      label="Select one or more services this maid can provide:"
    />
  );
}
