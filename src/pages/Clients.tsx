import { useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { mockClients, mockMaids } from "@/data/mockData";
import { SERVICE_LABELS, ServiceType, ClientRequirement, MaidProfile, SERVICE_ICONS } from "@/types/maid";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MUMBAI_AREAS } from "@/data/serviceSkills";
import { Plus, Target, MapPin, Clock, IndianRupee } from "lucide-react";

function matchScore(client: ClientRequirement, maid: MaidProfile): { total: number; breakdown: string[] } {
  let score = 0;
  const reasons: string[] = [];

  // Service match (30 pts)
  const serviceOverlap = client.services_needed.filter((s) => maid.services.includes(s));
  const serviceScore = Math.round((serviceOverlap.length / client.services_needed.length) * 30);
  score += serviceScore;
  reasons.push(`Services: ${serviceScore}/30 (${serviceOverlap.length}/${client.services_needed.length} match)`);

  // Location (25 pts)
  const locMatch = maid.work_area.toLowerCase() === client.location.toLowerCase();
  const locScore = locMatch ? 25 : 0;
  score += locScore;
  reasons.push(`Location: ${locScore}/25 ${locMatch ? "(exact)" : "(different)"}`);

  // Salary (20 pts)
  if (maid.salary_expectation) {
    if (maid.salary_expectation <= client.budget_max) {
      score += 20;
      reasons.push("Salary: 20/20 (within budget)");
    } else if (maid.salary_expectation <= client.budget_max * 1.2) {
      score += 10;
      reasons.push("Salary: 10/20 (slightly over)");
    } else {
      reasons.push("Salary: 0/20 (over budget)");
    }
  }

  // Hours (15 pts)
  const maidHours = parseInt(maid.work_hours);
  const clientHours = parseInt(client.hours_needed);
  if (maidHours >= clientHours) {
    score += 15;
    reasons.push("Hours: 15/15 (available)");
  } else {
    reasons.push("Hours: 0/15 (insufficient)");
  }

  // Experience (10 pts)
  const exp = maid.experience_years || 0;
  const expScore = Math.min(10, exp);
  score += expScore;
  reasons.push(`Experience: ${expScore}/10 (${exp}y)`);

  return { total: score, breakdown: reasons };
}

export default function Clients() {
  const [tab, setTab] = useState("list");
  const [selectedClient, setSelectedClient] = useState<ClientRequirement | null>(null);
  const [newReq, setNewReq] = useState<Record<string, any>>({});
  const [selectedServices, setSelectedServices] = useState<ServiceType[]>([]);

  const matchResults = selectedClient
    ? mockMaids
        .map((maid) => ({ maid, ...matchScore(selectedClient, maid) }))
        .sort((a, b) => b.total - a.total)
    : [];

  const update = (k: string, v: any) => setNewReq((p) => ({ ...p, [k]: v }));

  return (
    <AppLayout>
      <h2 className="mb-4 text-xl font-bold text-foreground">Client Requirements</h2>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="list">Requirements</TabsTrigger>
          <TabsTrigger value="add"><Plus className="mr-1 h-3 w-3" /> Add New</TabsTrigger>
          {selectedClient && <TabsTrigger value="match"><Target className="mr-1 h-3 w-3" /> Matches</TabsTrigger>}
        </TabsList>

        <TabsContent value="list">
          <div className="space-y-3">
            {mockClients.map((client) => (
              <Card key={client.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium text-foreground">{client.client_name}</p>
                      <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {client.location}</span>
                        <span className="flex items-center gap-1"><IndianRupee className="h-3 w-3" /> {client.budget_min/1000}-{client.budget_max/1000}K</span>
                        <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {client.timing}</span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {client.services_needed.map((s) => (
                          <Badge key={s} variant="outline" className="text-[10px]">{SERVICE_ICONS[s]} {SERVICE_LABELS[s]}</Badge>
                        ))}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{client.bhk} · {client.num_persons} person(s)</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => { setSelectedClient(client); setTab("match"); }}>
                      <Target className="mr-1 h-3 w-3" /> Match
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="add">
          <Card>
            <CardHeader><CardTitle className="text-sm">New Client Requirement</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Client Name</Label>
                  <Input placeholder="Name" value={newReq.client_name || ""} onChange={(e) => update("client_name", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Phone</Label>
                  <Input type="tel" placeholder="Phone" value={newReq.phone || ""} onChange={(e) => update("phone", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Location</Label>
                  <Select value={newReq.location || ""} onValueChange={(v) => update("location", v)}>
                    <SelectTrigger><SelectValue placeholder="Select area" /></SelectTrigger>
                    <SelectContent>{MUMBAI_AREAS.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Timing</Label>
                  <Input placeholder="e.g. 9 AM to 6 PM" value={newReq.timing || ""} onChange={(e) => update("timing", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Budget Min (₹)</Label>
                  <Input type="number" placeholder="16000" value={newReq.budget_min || ""} onChange={(e) => update("budget_min", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Budget Max (₹)</Label>
                  <Input type="number" placeholder="17000" value={newReq.budget_max || ""} onChange={(e) => update("budget_max", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>BHK</Label>
                  <Input placeholder="e.g. 2BHK" value={newReq.bhk || ""} onChange={(e) => update("bhk", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Hours Needed</Label>
                  <Select value={newReq.hours_needed || ""} onValueChange={(v) => update("hours_needed", v)}>
                    <SelectTrigger><SelectValue placeholder="Hours" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="8">8 Hours</SelectItem>
                      <SelectItem value="10">10 Hours</SelectItem>
                      <SelectItem value="12">12 Hours</SelectItem>
                      <SelectItem value="24">24 Hours</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Services Needed</Label>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(SERVICE_LABELS) as ServiceType[]).map((s) => (
                    <Badge key={s} variant={selectedServices.includes(s) ? "default" : "outline"} className="cursor-pointer" onClick={() => {
                      setSelectedServices((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]);
                    }}>{SERVICE_ICONS[s]} {SERVICE_LABELS[s]}</Badge>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Special Requirements</Label>
                <Textarea placeholder="Any special needs..." value={newReq.special || ""} onChange={(e) => update("special", e.target.value)} rows={2} />
              </div>
              <Button className="w-full">Save Requirement</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="match">
          {selectedClient && (
            <div>
              <Card className="mb-4">
                <CardContent className="p-4">
                  <p className="text-sm font-semibold text-foreground">{selectedClient.client_name}'s Requirement</p>
                  <p className="text-xs text-muted-foreground">
                    {selectedClient.services_needed.map((s) => SERVICE_LABELS[s]).join(" + ")} · {selectedClient.location} · ₹{selectedClient.budget_min/1000}-{selectedClient.budget_max/1000}K · {selectedClient.timing}
                  </p>
                </CardContent>
              </Card>

              <p className="mb-3 text-sm text-muted-foreground">{matchResults.length} profiles ranked by match score</p>

              <div className="space-y-3">
                {matchResults.map(({ maid, total, breakdown }) => (
                  <Card key={maid.id}>
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg font-bold text-primary">
                          {total}%
                        </div>
                        <div className="min-w-0 flex-1">
                          <Link to={`/maid/${maid.id}`} className="font-medium text-primary hover:underline">{maid.name}</Link>
                          <p className="text-xs text-muted-foreground">{maid.work_area} · ₹{maid.salary_expectation?.toLocaleString()} · {maid.work_hours}hrs</p>
                          <div className="mt-2 space-y-0.5">
                            {breakdown.map((r, i) => (
                              <p key={i} className="text-[10px] text-muted-foreground">{r}</p>
                            ))}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
}
