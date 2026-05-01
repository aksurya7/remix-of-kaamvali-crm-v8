import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileUp, Download, Users, UserPlus } from "lucide-react";

export default function ImportExport() {
  const navigate = useNavigate();

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">Data Management</h2>
          <p className="text-xs text-muted-foreground">Import data into the system or export existing data.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {/* Import */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <FileUp className="h-4 w-4 text-primary" /> Import Data
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-xs text-muted-foreground">Bulk-create records from a validated CSV file.</p>
              <Button variant="outline" className="w-full justify-start" onClick={() => navigate("/import/maids")}>
                <UserPlus className="mr-2 h-4 w-4" /> Import Maids
              </Button>
              <Button variant="outline" className="w-full justify-start" onClick={() => navigate("/import/clients")}>
                <Users className="mr-2 h-4 w-4" /> Import Clients
              </Button>
            </CardContent>
          </Card>

          {/* Export */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Download className="h-4 w-4 text-primary" /> Export Data
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-xs text-muted-foreground">Download maids, clients and requirements as CSV.</p>
              <div className="rounded-md border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                Export module coming next
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
