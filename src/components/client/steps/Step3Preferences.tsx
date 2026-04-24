import MaidPreferencesForm from "@/components/shared/MaidPreferencesForm";

interface Props {
  form: Record<string, any>;
  onChange: (k: string, v: any) => void;
}

export default function Step3Preferences({ form, onChange }: Props) {
  return <MaidPreferencesForm form={form} onChange={onChange} />;
}
