import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, MessageCircle, Mail, BookOpen } from "lucide-react";

const docs = [
  {
    category: "WhatsApp Integration",
    icon: MessageCircle,
    guides: [
      {
        title: "Sending Single Messages",
        steps: [
          "Go to Maid or Client profile",
          "Click the 'WA' or WhatsApp button",
          "Select a message template or write a custom message",
          "Variables like {{name}}, {{location}} are auto-filled",
          "Click 'Send via WhatsApp' — opens wa.me link",
          "Confirm send in WhatsApp app",
        ],
      },
      {
        title: "Bulk WhatsApp Campaigns",
        steps: [
          "Go to Maids or Clients list page",
          "Click 'Select' button to enter selection mode",
          "Select recipients using checkboxes or 'Select All'",
          "Click the green 'WhatsApp (N)' button",
          "Choose a template or write custom message",
          "Click 'Start Sending' — messages open one-by-one with 5-8 second delay",
          "Confirm each message in WhatsApp",
          "Monitor progress in the campaign dialog",
        ],
      },
      {
        title: "Best Practices — Avoid Bans",
        steps: [
          "Keep daily messages under the configured limit (default: 50)",
          "Don't send the same message to too many people",
          "Vary your messages — use different templates",
          "Don't send messages to people who haven't interacted with you",
          "Take breaks between campaigns",
          "If you get a temporary restriction, wait 24-48 hours before sending again",
        ],
      },
    ],
  },
  {
    category: "CRM Usage Guide",
    icon: BookOpen,
    guides: [
      {
        title: "Registering a New Maid",
        steps: [
          "Go to 'Add Maid' from the sidebar",
          "Fill in basic info (Name, Phone, Gender — required)",
          "Select service types and work areas",
          "Add skills for each selected service",
          "Upload documents (Aadhaar, photo, etc.) — optional",
          "Review readiness checklist and submit",
        ],
      },
      {
        title: "Managing Client Requirements",
        steps: [
          "Go to 'Clients' page",
          "Click 'Add New' tab to create a requirement",
          "Fill in: Name, Phone, Location, Services Needed, Budget",
          "Saved clients appear in Requirements list",
          "Use 'Match' to find suitable maids",
          "Use 'Auto Match' tab to see all client-maid opportunities",
        ],
      },
      {
        title: "Managing Leads & Pipeline",
        steps: [
          "Each client has a pipeline stage (Fresh → Follow Up → Negotiation → Won/Lost)",
          "Click 'Edit' on a client to update pipeline stage",
          "Set lead qualification: Legit / Not Legit / Unknown",
          "Add lead score (0-10) based on conversion probability",
          "Track enrollment status and contract details",
          "Use filters on client list to segment leads",
        ],
      },
      {
        title: "Using Smart Match",
        steps: [
          "Select a client from the list and click 'Match'",
          "System scores all maids based on: Services, Location, Salary, Hours, Experience, Language",
          "Adjust match weights using the settings icon",
          "View fulfillment probability percentage",
          "Share top matches via WhatsApp",
        ],
      },
      {
        title: "Soft Delete & Trash",
        steps: [
          "Deleting a maid or client moves it to Trash (not permanent)",
          "Go to 'Trash' in sidebar to see deleted records",
          "Restore: click 'Restore' to bring the record back",
          "Permanent delete: type DELETE to confirm",
          "Records in trash are auto-deleted after 30 days",
        ],
      },
    ],
  },
  {
    category: "Email Integration (Future)",
    icon: Mail,
    guides: [
      {
        title: "Setting Up Email Notifications",
        steps: [
          "Email integration is planned for a future update",
          "Will support automated notifications for:",
          "— New client registration",
          "— Match found alerts",
          "— Contract expiry reminders",
          "— Daily summary reports",
        ],
      },
    ],
  },
];

export default function DocumentationSection() {
  return (
    <div className="space-y-4">
      {docs.map((section) => (
        <Card key={section.category}>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <section.icon className="h-4 w-4" />
              {section.category}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {section.guides.map((guide) => (
              <Collapsible key={guide.title}>
                <CollapsibleTrigger className="flex w-full items-center justify-between rounded-md border p-3 text-left text-sm font-medium hover:bg-muted transition-colors">
                  {guide.title}
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-3 pb-3 pt-2">
                  <ol className="space-y-1.5">
                    {guide.steps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                        <Badge variant="outline" className="shrink-0 text-[10px] h-5 w-5 flex items-center justify-center p-0">
                          {i + 1}
                        </Badge>
                        {step}
                      </li>
                    ))}
                  </ol>
                </CollapsibleContent>
              </Collapsible>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
