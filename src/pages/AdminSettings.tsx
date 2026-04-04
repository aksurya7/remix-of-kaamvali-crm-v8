import AppLayout from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SERVICE_LABELS, ServiceType } from "@/types/maid";
import { SERVICE_SKILLS } from "@/data/serviceSkills";
import { Badge } from "@/components/ui/badge";

export default function AdminSettings() {
  return (
    <AppLayout>
      <h2 className="mb-4 text-xl font-bold text-foreground">Admin Settings</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        Manage skill fields for each service type. In the full version, you can add/remove/reorder fields here.
      </p>

      <div className="space-y-4">
        {(Object.keys(SERVICE_LABELS) as ServiceType[]).map((service) => (
          <Card key={service}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">{SERVICE_LABELS[service]} — Skill Fields</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {SERVICE_SKILLS[service].map((skill) => (
                  <Badge key={skill} variant="outline" className="text-xs">{skill}</Badge>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground italic">
                Admin field management will be enabled with database integration.
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </AppLayout>
  );
}
