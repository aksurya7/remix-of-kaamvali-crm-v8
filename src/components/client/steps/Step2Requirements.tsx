import ClientRequirementsManager from "@/components/shared/ClientRequirementsManager";

interface Props {
  clientId: string;
}

export default function Step2Requirements({ clientId }: Props) {
  return <ClientRequirementsManager clientId={clientId} />;
}
