import ClientRequirementsManager from "@/components/shared/ClientRequirementsManager";

interface Props {
  clientId: string;
}

export default function ClientRequirements({ clientId }: Props) {
  return <ClientRequirementsManager clientId={clientId} compact />;
}
