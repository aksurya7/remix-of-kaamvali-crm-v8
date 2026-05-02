import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";

export type DuplicateMode = "update" | "skip" | "create";

interface Props {
  value: DuplicateMode;
  onChange: (v: DuplicateMode) => void;
}

const HELP: Record<DuplicateMode, string> = {
  update: "If phone already exists → update that record (recommended)",
  skip: "If phone already exists → skip the row, keep current data",
  create: "Always insert as a new record (may create duplicates)",
};

export default function DuplicateModeSelect({ value, onChange }: Props) {
  return (
    <div className="flex items-center gap-3">
      <Label className="text-xs whitespace-nowrap">Duplicate handling</Label>
      <Select value={value} onValueChange={(v) => onChange(v as DuplicateMode)}>
        <SelectTrigger className="h-8 w-[220px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="update">Update existing</SelectItem>
          <SelectItem value="skip">Skip duplicates</SelectItem>
          <SelectItem value="create">Always create new</SelectItem>
        </SelectContent>
      </Select>
      <span className="text-xs text-muted-foreground">{HELP[value]}</span>
    </div>
  );
}
