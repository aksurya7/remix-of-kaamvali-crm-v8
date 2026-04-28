import { useEffect, useRef } from "react";
import { useCommunities, useReligions } from "@/hooks/useGlobalData";
import SearchableSelectWithAdd from "./SearchableSelectWithAdd";

interface Props {
  religion: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}

export default function CommunitySelect({ religion, value, onChange, placeholder = "Select community" }: Props) {
  const { religions } = useReligions();
  const { names: options, loading, refetch } = useCommunities(religion || undefined);
  const prevReligion = useRef(religion);

  // Reset community when religion changes and current value not in new list
  useEffect(() => {
    if (prevReligion.current !== religion && value) {
      if (options.length > 0 && !options.includes(value)) onChange("");
    }
    prevReligion.current = religion;
  }, [religion, value, onChange, options]);

  if (!religion) {
    return (
      <SearchableSelectWithAdd
        value="" onChange={() => {}} options={[]}
        placeholder="Select religion first" disabled
      />
    );
  }

  const religionId = religions.find((r) => r.name === religion)?.id;

  return (
    <SearchableSelectWithAdd
      value={value || ""}
      onChange={onChange}
      options={options}
      placeholder={placeholder}
      searchPlaceholder="Search or type new community..."
      loading={loading}
      addNew={
        religionId
          ? {
              fieldName: `community:${religion}`,
              table: "communities",
              extraInsert: { religion_id: religionId },
              onAdded: async () => { await refetch(); },
              createdBy: "Caller",
            }
          : undefined
      }
    />
  );
}
