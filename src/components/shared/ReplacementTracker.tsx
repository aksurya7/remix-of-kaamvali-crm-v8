import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Loader2, Search, User, ArrowRight, Calendar, Star } from "lucide-react";
import { logActivity } from "@/lib/activityLogger";

interface Replacement {
  id: string;
  client_id: string;
  old_maid_id: string | null;
  new_maid_id: string | null;
  replacement_date: string;
  reason: string | null;
  requested_by: string;
  satisfaction_rating: number | null;
  cost_impact: number;
  days_since_last_replacement: number;
  notes: string | null;
  created_at: string;
  old_maid?: { name: string; maid_id: string | null };
  new_maid?: { name: string; maid_id: string | null };
}

interface Props {
  clientId: string;
  maxReplacements: number;
}

const REPLACEMENT_REASONS = [
  "Client unsatisfied",
  "Maid left",
  "Maid unavailable",
  "Service quality issue",
  "Behavior issue",
  "Schedule conflict",
  "Salary disagreement",
  "Other",
];

export default function ReplacementTracker({ clientId, maxReplacements }: Props) {
  const [replacements, setReplacements] = useState<Replacement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [oldMaidSearch, setOldMaidSearch] = useState("");
  const [newMaidSearch, setNewMaidSearch] = useState("");
  const [oldResults, setOldResults] = useState<any[]>([]);
  const [newResults, setNewResults] = useState<any[]>([]);
  const [selectedOld, setSelectedOld] = useState<any>(null);
  const [selectedNew, setSelectedNew] = useState<any>(null);
  const [reason, setReason] = useState("");
  const [requestedBy, setRequestedBy] = useState("Client");
  const [rating, setRating] = useState("");
  const [costImpact, setCostImpact] = useState("");
  const [notes, setNotes] = useState("");
  const { toast } = useToast();

  const fetchReplacements = async () => {
    const { data } = await supabase
      .from("client_replacements")
      .select("*")
      .eq("client_id", clientId)
      .order("replacement_date", { ascending: false });

    if (data && data.length > 0) {
      const maidIds = [...new Set(data.flatMap((r: any) => [r.old_maid_id, r.new_maid_id].filter(Boolean)))];
      const { data: maids } = await supabase.from("maids").select("id, name, maid_id").in("id", maidIds);
      const maidMap = Object.fromEntries((maids || []).map((m) => [m.id, m]));
      setReplacements(data.map((r: any) => ({
        ...r,
        old_maid: r.old_maid_id ? maidMap[r.old_maid_id] : null,
        new_maid: r.new_maid_id ? maidMap[r.new_maid_id] : null,
      })));
    } else {
      setReplacements([]);
    }
    setLoading(false);
  };

  useEffect(() => { fetchReplacements(); }, [clientId]);

  const searchMaid = async (q: string, setter: (r: any[]) => void) => {
    if (q.length < 2) { setter([]); return; }
    const { data } = await supabase.from("maids").select("id, name, maid_id, work_area, phone")
      .is("deleted_at", null)
      .or(`name.ilike.%${q}%,phone.ilike.%${q}%,maid_id.ilike.%${q}%`)
      .limit(8);
    setter(data || []);
  };

  const addReplacement = async () => {
    // Calculate days since last replacement
    let daysSince = 0;
    if (replacements.length > 0) {
      const lastDate = new Date(replacements[0].replacement_date);
      daysSince = Math.ceil((Date.now() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
    }

    const { error } = await supabase.from("client_replacements").insert({
      client_id: clientId,
      old_maid_id: selectedOld?.id || null,
      new_maid_id: selectedNew?.id || null,
      reason: reason || null,
      requested_by: requestedBy,
      satisfaction_rating: parseInt(rating) || null,
      cost_impact: parseInt(costImpact) || 0,
      days_since_last_replacement: daysSince,
      notes: notes || null,
    });

    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }

    // Update replacements_used counter
    await supabase.from("clients").update({
      replacements_used: (replacements.length + 1),
    } as any).eq("id", clientId);

    logActivity("client_edited", `Replacement logged: ${selectedOld?.name || "?"} → ${selectedNew?.name || "?"}`, "client", clientId);
    toast({ title: "Replacement logged ✅" });
    resetForm();
    fetchReplacements();
  };

  const resetForm = () => {
    setShowAdd(false);
    setSelectedOld(null);
    setSelectedNew(null);
    setOldMaidSearch("");
    setNewMaidSearch("");
    setReason("");
    setRating("");
    setCostImpact("");
    setNotes("");
  };

  if (loading) return <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin text-primary" /></div>;

  const used = replacements.length;
  const remaining = Math.max(0, maxReplacements - used);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-primary">🔄 Replacements</h3>
          <Badge variant={remaining > 0 ? "outline" : "destructive"} className="text-[10px]">
            {used}/{maxReplacements} used
          </Badge>
        </div>
        {!showAdd && (
          <Button size="sm" variant="outline" onClick={() => setShowAdd(true)}>
            <Plus className="mr-1 h-3 w-3" /> Log Replacement
          </Button>
        )}
      </div>

      {showAdd && (
        <Card className="border-dashed border-primary/40">
          <CardContent className="p-3 space-y-3">
            <p className="text-xs font-semibold text-primary">New Replacement</p>

            {/* Old maid search */}
            <div className="space-y-1">
              <Label className="text-[10px]">Previous Maid</Label>
              {selectedOld ? (
                <div className="flex items-center gap-2 bg-muted rounded-md p-2">
                  <User className="h-3 w-3" />
                  <span className="text-xs font-medium">{selectedOld.name}</span>
                  {selectedOld.maid_id && <Badge variant="outline" className="text-[9px]">{selectedOld.maid_id}</Badge>}
                  <Button size="sm" variant="ghost" className="h-5 ml-auto text-[10px]" onClick={() => setSelectedOld(null)}>×</Button>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input className="h-8 text-xs pl-7" placeholder="Search maid..." value={oldMaidSearch}
                      onChange={(e) => { setOldMaidSearch(e.target.value); searchMaid(e.target.value, setOldResults); }} />
                  </div>
                  {oldResults.length > 0 && (
                    <div className="max-h-28 overflow-y-auto border rounded-md p-1 space-y-0.5">
                      {oldResults.map((m) => (
                        <button key={m.id} className="w-full text-left px-2 py-1 text-xs rounded hover:bg-muted flex items-center gap-2"
                          onClick={() => { setSelectedOld(m); setOldResults([]); }}>
                          <span className="font-medium">{m.name}</span>
                          {m.maid_id && <span className="text-muted-foreground">{m.maid_id}</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex justify-center"><ArrowRight className="h-4 w-4 text-muted-foreground" /></div>

            {/* New maid search */}
            <div className="space-y-1">
              <Label className="text-[10px]">New Maid</Label>
              {selectedNew ? (
                <div className="flex items-center gap-2 bg-muted rounded-md p-2">
                  <User className="h-3 w-3" />
                  <span className="text-xs font-medium">{selectedNew.name}</span>
                  {selectedNew.maid_id && <Badge variant="outline" className="text-[9px]">{selectedNew.maid_id}</Badge>}
                  <Button size="sm" variant="ghost" className="h-5 ml-auto text-[10px]" onClick={() => setSelectedNew(null)}>×</Button>
                </div>
              ) : (
                <>
                  <div className="relative">
                    <Search className="absolute left-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input className="h-8 text-xs pl-7" placeholder="Search maid..." value={newMaidSearch}
                      onChange={(e) => { setNewMaidSearch(e.target.value); searchMaid(e.target.value, setNewResults); }} />
                  </div>
                  {newResults.length > 0 && (
                    <div className="max-h-28 overflow-y-auto border rounded-md p-1 space-y-0.5">
                      {newResults.map((m) => (
                        <button key={m.id} className="w-full text-left px-2 py-1 text-xs rounded hover:bg-muted flex items-center gap-2"
                          onClick={() => { setSelectedNew(m); setNewResults([]); }}>
                          <span className="font-medium">{m.name}</span>
                          {m.maid_id && <span className="text-muted-foreground">{m.maid_id}</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-[10px]">Reason</Label>
                <Select value={reason} onValueChange={setReason}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {REPLACEMENT_REASONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[10px]">Requested By</Label>
                <Select value={requestedBy} onValueChange={setRequestedBy}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Client">Client</SelectItem>
                    <SelectItem value="Maid">Maid</SelectItem>
                    <SelectItem value="Agency">Agency</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[10px]">Satisfaction (1-5)</Label>
                <Input type="number" min="1" max="5" className="h-8 text-xs" value={rating} onChange={(e) => setRating(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px]">Cost Impact (₹)</Label>
                <Input type="number" className="h-8 text-xs" value={costImpact} onChange={(e) => setCostImpact(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px]">Notes</Label>
              <Textarea className="text-xs" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={addReplacement}>Log Replacement</Button>
              <Button size="sm" variant="ghost" onClick={resetForm}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {replacements.length === 0 && !showAdd && (
        <p className="text-xs text-muted-foreground text-center py-3">No replacements logged yet.</p>
      )}

      {replacements.map((r, idx) => (
        <Card key={r.id}>
          <CardContent className="p-3">
            <div className="flex items-center gap-2 text-xs">
              <Badge variant="outline" className="text-[9px]">#{replacements.length - idx}</Badge>
              <span className="font-medium text-foreground">{r.old_maid?.name || "Unknown"}</span>
              <ArrowRight className="h-3 w-3 text-muted-foreground" />
              <span className="font-medium text-foreground">{r.new_maid?.name || "Unknown"}</span>
              {r.reason && <Badge variant="secondary" className="text-[9px]">{r.reason}</Badge>}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> {new Date(r.replacement_date).toLocaleDateString()}</span>
              <span>By: {r.requested_by}</span>
              {r.satisfaction_rating && <span className="flex items-center gap-1"><Star className="h-3 w-3" /> {r.satisfaction_rating}/5</span>}
              {r.cost_impact > 0 && <span>Cost: ₹{r.cost_impact.toLocaleString()}</span>}
              {r.days_since_last_replacement > 0 && <span>{r.days_since_last_replacement} days since last</span>}
            </div>
            {r.notes && <p className="mt-1 text-[10px] text-muted-foreground">{r.notes}</p>}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
