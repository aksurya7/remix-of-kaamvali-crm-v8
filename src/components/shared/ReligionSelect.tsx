import { useReligions } from "@/hooks/useGlobalData";
import SearchableSelectWithAdd from "./SearchableSelectWithAdd";

interface Props {
  value: string | null | undefined;
  onChange: (v: string) => void;
  placeholder?: string;
}

export default function ReligionSelect({ value, onChange, placeholder = "Select religion" }: Props) {
  const { names, loading, refetch } = useReligions();

  return (
    <SearchableSelectWithAdd
      value={value || ""}
      onChange={onChange}
      options={names}
      placeholder={placeholder}
      searchPlaceholder="Search or type new religion..."
      loading={loading}
      addNew={{
        fieldName: "religion",
        table: "religions",
        onAdded: async () => { await refetch(); },
        createdBy: "Caller",
      }}
    />
  );
}
