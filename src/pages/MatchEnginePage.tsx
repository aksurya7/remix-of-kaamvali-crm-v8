import { useSearchParams, Link } from "react-router-dom";
import { useState, useEffect } from "react";
import AppLayout from "@/components/layout/AppLayout";
import MatchEngine from "@/components/shared/MatchEngine";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, ArrowLeft, MapPin, IndianRupee, Clock, Briefcase, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useServiceCategories } from "@/hooks/useServiceCategories";

export default function MatchEnginePage() {
  const [searchParams] = useSearchParams();
  const requirementId = searchParams.get("requirementId");
  const [requirement, setRequirement] = useState<any>(null);
  const [clientName, setClientName] = useState("");
  const [clientLocation, setClientLocation] = useState("");
  const [loading, setLoading] = useState(true);
  const { labelMap, iconMap } = useServiceCategories();

  useEffect(() => {
    if (!requirementId) { setLoading(false); return; }
    (async () => {
      const { data: req } = await supabase.from("client_requirements").select("*").eq("id", requirementId).maybeSingle();
      if (req) {
        setRequirement(req);
        const { data: cl } = await supabase.from("clients").select("client_name, location").eq("id", req.client_id).maybeSingle();
        if (cl) {
          setClientName(cl.client_name);
          setClientLocation(cl.location);
        }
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

  const skills = requirement.skills as Record<string, string[]> | null;
  const reqSkills = skills?.[requirement.service_type] || [];

  return (
    <AppLayout>
      {/* Back button */}
      <div className="mb-3 flex items-center gap-3">
        <Link to={`/client/${requirement.client_id}`}>
          <Button variant="ghost" size="sm"><ArrowLeft className="mr-1 h-4 w-4" /> {clientName || "Back"}</Button>
        </Link>
        <h2 className="text-lg font-bold text-foreground">Match Engine</h2>
      </div>

      {/* Context Card */}
      <Card className="mb-4 border-primary/20 bg-primary/5">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Client Info */}
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Client</p>
              <p className="font-semibold text-foreground">{clientName}</p>
              <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
                <MapPin className="h-3 w-3" /> {clientLocation}
              </p>
            </div>
            {/* Requirement Info */}
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground mb-1">Requirement</p>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant="secondary" className="gap-1">
                  <Wrench className="h-3 w-3" />
                  {iconMap[requirement.service_type] || "🔧"} {labelMap[requirement.service_type] || requirement.service_type}
                </Badge>
                <Badge variant="outline" className="gap-1">
                  <Briefcase className="h-3 w-3" />
                  {requirement.work_type?.replace("_", " ")}
                </Badge>
                <Badge variant="outline" className="gap-1">
                  <Clock className="h-3 w-3" />
                  {requirement.hours_needed}h
                </Badge>
                <Badge variant="outline" className="gap-1">
                  <IndianRupee className="h-3 w-3" />
                  ₹{requirement.budget_min?.toLocaleString()} – ₹{requirement.budget_max?.toLocaleString()}
                </Badge>
              </div>
              {reqSkills.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  <span className="text-[10px] text-muted-foreground mr-1">Skills:</span>
                  {reqSkills.map((s: string) => (
                    <Badge key={s} variant="secondary" className="text-[10px] px-1.5 py-0">{s}</Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Match Engine */}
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
          skills: requirement.skills as Record<string, string[]> | undefined,
        }}
        clientId={requirement.client_id}
      />
    </AppLayout>
  );
}
