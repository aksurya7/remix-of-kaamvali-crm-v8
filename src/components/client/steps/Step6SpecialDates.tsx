import SpecialDatesEditor, { SpecialDate } from "@/components/shared/SpecialDatesEditor";

interface Props {
  form: Record<string, any>;
  onChange: (k: string, v: any) => void;
}

export default function Step6SpecialDates({ form, onChange }: Props) {
  const dates: SpecialDate[] = form.special_dates || [];
  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold flex items-center gap-2">💝 Special Dates &amp; Relationship CRM</h3>
        <p className="text-xs text-muted-foreground">Birthdays, anniversaries, festivals — used for reminders and outreach.</p>
      </div>
      <SpecialDatesEditor value={dates} onChange={(next) => onChange("special_dates", next)} />
    </div>
  );
}
