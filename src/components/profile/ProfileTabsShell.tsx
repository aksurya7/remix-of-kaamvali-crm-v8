import { ReactNode } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";

export interface ProfileTab {
  key: string;
  label: string;
  icon?: ReactNode;
  content: ReactNode;
}

interface ProfileTabsShellProps {
  /** Hero block, rendered full-width above tabs. */
  hero: ReactNode;
  /** Tabs for the main column (left, 8 cols on desktop). */
  tabs: ProfileTab[];
  /** Default active tab key. */
  defaultTab?: string;
  /** Right-rail widgets (4 cols on desktop, stacked). */
  rail?: ReactNode[];
  /** Collapsible bottom section (e.g. change history). */
  footer?: ReactNode;
}

/**
 * Horizontal profile layout: hero on top → 8/4 split with tabbed content and a sticky-ish right rail.
 * On `<lg` screens the rail collapses below the tabs.
 */
export default function ProfileTabsShell({ hero, tabs, defaultTab, rail, footer }: ProfileTabsShellProps) {
  const initial = defaultTab && tabs.find((t) => t.key === defaultTab) ? defaultTab : tabs[0]?.key;

  return (
    <div className="space-y-3">
      {hero}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Main */}
        <div className="lg:col-span-8 min-w-0">
          <Tabs defaultValue={initial} className="w-full">
            <TabsList className="w-full justify-start overflow-x-auto h-9 sticky top-0 z-20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/70 border-b border-border rounded-none">
              {tabs.map((t) => (
                <TabsTrigger key={t.key} value={t.key} className="text-xs gap-1.5">
                  {t.icon}
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
            {tabs.map((t) => (
              <TabsContent key={t.key} value={t.key} className="mt-3 space-y-2">
                {t.content}
              </TabsContent>
            ))}
          </Tabs>
        </div>

        {/* Right rail */}
        {rail && rail.length > 0 && (
          <aside className="lg:col-span-4 space-y-2 min-w-0">
            {rail.map((widget, i) => (
              <Card key={i}>
                <CardContent className="p-3">{widget}</CardContent>
              </Card>
            ))}
          </aside>
        )}
      </div>

      {footer}
    </div>
  );
}
