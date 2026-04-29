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

  // Reset community ONLY when religion actively changes (user action) — not on remount/refetch.
  // Never clear on options mismatch (admin may have renamed; SearchableSelectWithAdd will inject the value).
  useEffect(() => {
    if (prevReligion.current && prevReligion.current !== religion && value) {
      onChange("");
    }
    prevReligion.current = religion;
  }, [religion, value, onChange]);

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
