import MaidPreferencesForm from "@/components/shared/MaidPreferencesForm";

interface Props {
  form: Record<string, any>;
  onChange: (k: string, v: any) => void;
}

export default function Step3Preferences({ form, onChange }: Props) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg">👤</span>
        <h3 className="text-sm font-semibold text-foreground">Maid Preferences — What kind of maid does the client want?</h3>
      </div>
      <MaidPreferencesForm form={form} onChange={onChange} />
    </div>
  );
}
