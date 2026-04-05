import { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { LayoutDashboard, UserPlus, Search, Users, Settings, MessageSquare, Upload, Activity } from "lucide-react";

const navItems = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/register", label: "Add Maid", icon: UserPlus },
  { path: "/maids", label: "Maids", icon: Search },
  { path: "/clients", label: "Clients", icon: Users },
  { path: "/chat", label: "AI Chat", icon: MessageSquare },
  { path: "/upload", label: "Upload", icon: Upload },
  { path: "/admin/logs", label: "Logs", icon: Activity },
  { path: "/admin/settings", label: "Settings", icon: Settings },
];

export default function AppLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0 md:pl-56">
      {/* Desktop sidebar */}
      <aside className="fixed left-0 top-0 z-40 hidden h-full w-56 border-r border-border bg-card md:block">
        <div className="flex h-14 items-center gap-2 border-b border-border px-4">
          <span className="text-xl">🧹</span>
          <span className="font-bold text-foreground">kaamvali.com</span>
        </div>
        <nav className="flex flex-col gap-1 p-3">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                pathname === item.path
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-border bg-card md:hidden">
        {navItems.slice(0, 5).map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors ${
              pathname === item.path ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <item.icon className="h-5 w-5" />
            {item.label}
          </Link>
        ))}
      </nav>

      {/* Main content */}
      <main className="min-h-screen">
        <header className="sticky top-0 z-30 flex h-14 items-center border-b border-border bg-card/80 px-4 backdrop-blur-sm md:px-6">
          <h1 className="text-lg font-semibold text-foreground">kaamvali.com</h1>
        </header>
        <div className="p-4 md:p-6">{children}</div>
      </main>
    </div>
  );
}
