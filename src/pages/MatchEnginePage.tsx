import { useSearchParams, Link } from "react-router-dom";
import { useState, useEffect } from "react";
import AppLayout from "@/components/layout/AppLayout";
import MatchEngine from "@/components/shared/MatchEngine";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function MatchEnginePage() {
  const [searchParams] = useSearchParams();
  const requirementId = searchParams.get("requirementId");
  const [requirement, setRequirement] = useState<any>(null);
  const [clientName, setClientName] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!requirementId) { setLoading(false); return; }
    (async () => {
      const { data: req } = await supabase.from("client_requirements").select("*").eq("id", requirementId).maybeSingle();
      if (req) {
        setRequirement(req);
        const { data: cl } = await supabase.from("clients").select("client_name").eq("id", req.client_id).maybeSingle();
        if (cl) setClientName(cl.client_name);
      }
      setLoading(false);
    })();
  }, [requirementId]);

  if (loading) return <AppLayout><div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div></AppLayout>;

  if (!requirement) return (
    <AppLayout>
      <div className="text-center py-12">
        <p className="text-muted-foreground">No requirement found.</p>
        <Link to="/clients"><Button variant="link">← Back to Clients</Button></Link>
      </div>
    </AppLayout>
  );

  return (
    <AppLayout>
      <div className="mb-4 flex items-center gap-3">
        <Link to={`/client/${requirement.client_id}`}>
          <Button variant="ghost" size="sm"><ArrowLeft className="mr-1 h-4 w-4" /> {clientName || "Back"}</Button>
        </Link>
        <h2 className="text-lg font-bold text-foreground">Match Engine</h2>
      </div>
      <MatchEngine
        requirement={{
          id: requirement.id,
          client_id: requirement.client_id,
          service_type: requirement.service_type,
          location: requirement.location,
          budget_min: requirement.budget_min,
          budget_max: requirement.budget_max,
          hours_needed: requirement.hours_needed,
          work_type: requirement.work_type,
          skills: requirement.skills,
        }}
        clientId={requirement.client_id}
      />
    </AppLayout>
  );
}
