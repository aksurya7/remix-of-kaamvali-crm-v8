import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, UserPlus, Search, Users, Settings, MessageSquare, Upload, Activity, MoreHorizontal, MessageCircle, Trash2, LogOut, UserCircle, FileText, Compass, ClipboardList, RefreshCw, PanelLeftClose, PanelLeftOpen, Bell, Database, Download, FileUp } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useTheme } from "@/components/ThemeProvider";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import TaskNotificationBell from "@/components/tasks/TaskNotificationBell";
import { useUserRole } from "@/hooks/useUserRole";

type NavItem = { path: string; label: string; icon: any; roles?: ("admin" | "manager_head" | "manager" | "caller")[] };
type NavGroup = { label?: string; items: NavItem[] };

const navGroups: NavGroup[] = [
  {
    items: [
      { path: "/", label: "Dashboard", icon: LayoutDashboard },
      { path: "/register", label: "Add Maid", icon: UserPlus },
      { path: "/maids", label: "Maids", icon: Search },
      { path: "/clients", label: "Clients", icon: Users },
    ],
  },
  {
    label: "Operations",
    items: [
      { path: "/contracts", label: "Contracts", icon: FileText },
      { path: "/explorer", label: "Explorer", icon: Compass },
      { path: "/tasks", label: "Tasks", icon: ClipboardList },
      { path: "/replacements", label: "Replacements", icon: RefreshCw },
      { path: "/chat", label: "Genie", icon: MessageSquare },
    ],
  },
  {
    label: "Data Management",
    items: [
      { path: "/import-export", label: "Import / Export", icon: Database, roles: ["admin", "manager_head", "manager"] },
      { path: "/import/maids", label: "Import Maids", icon: FileUp, roles: ["admin", "manager_head", "manager"] },
      { path: "/import/clients", label: "Import Clients", icon: FileUp, roles: ["admin", "manager_head", "manager"] },
    ],
  },
  {
    label: "Admin",
    items: [
      { path: "/admin/reminders", label: "Reminders", icon: Bell },
      { path: "/admin/logs", label: "Logs", icon: Activity },
      { path: "/admin/messages", label: "Messages", icon: MessageCircle },
      { path: "/admin/trash", label: "Trash", icon: Trash2 },
      { path: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

export default function AppLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { logoUrl, companyName } = useTheme();
  const { user, signOut } = useAuth();
  const { role } = useUserRole();
  const [profileName, setProfileName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem("sidebar-collapsed");
    return saved !== null ? saved === "true" : true; // default collapsed
  });

  // Filter nav items by role
  const visibleGroups = navGroups
    .map((g) => ({
      ...g,
      items: g.items.filter((it) => !it.roles || it.roles.includes(role)),
    }))
    .filter((g) => g.items.length > 0);

  const flatItems = visibleGroups.flatMap((g) => g.items);
  const mobileMainItems = flatItems.slice(0, 4);
  const mobileMoreItems = flatItems.slice(4);

  useEffect(() => {
    localStorage.setItem("sidebar-collapsed", String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    if (user) {
      supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("id", user.id)
        .single()
        .then(({ data }) => {
          if (data) {
            setProfileName(data.full_name || user.email || "");
            setAvatarUrl(data.avatar_url || "");
          }
        });
    }
  }, [user]);

  const handleLogout = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  const initials = profileName
    ? profileName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
    : "U";

  const sidebarWidth = collapsed ? "w-14" : "w-48";
  const contentPadding = collapsed ? "md:pl-14" : "md:pl-48";

  return (
    <div className={`min-h-screen bg-background pb-16 md:pb-0 ${contentPadding} transition-all duration-200`}>
      {/* Desktop sidebar */}
      <aside className={`fixed left-0 top-0 z-40 hidden h-full ${sidebarWidth} border-r border-border bg-card md:flex md:flex-col transition-all duration-200`}>
        {/* Logo + collapse toggle */}
        <div className="flex h-11 items-center justify-between border-b border-border px-2">
          {!collapsed && (
            <div className="flex items-center gap-1.5 min-w-0">
              {logoUrl ? (
                <img src={logoUrl} alt={companyName} className="h-6 w-6 rounded object-contain" />
              ) : (
                <span className="text-base">🧹</span>
              )}
              <span className="font-semibold text-sm text-foreground truncate">{companyName}</span>
            </div>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="flex items-center justify-center h-7 w-7 rounded-md hover:bg-muted text-muted-foreground transition-colors mx-auto"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-1.5 overflow-y-auto">
          {visibleGroups.map((group, gi) => (
            <div key={gi} className="flex flex-col gap-0.5">
              {!collapsed && group.label && (
                <div className="px-2.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                  {group.label}
                </div>
              )}
              {collapsed && gi > 0 && <div className="my-1 mx-2 border-t border-border" />}
              {group.items.map((item) => {
                const isActive = pathname === item.path;
                const linkContent = (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    } ${collapsed ? "justify-center px-0" : ""}`}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );

                if (collapsed) {
                  return (
                    <Tooltip key={item.path} delayDuration={0}>
                      <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                      <TooltipContent side="right" className="text-xs">{item.label}</TooltipContent>
                    </Tooltip>
                  );
                }
                return linkContent;
              })}
            </div>
          ))}
        </nav>

        {/* User section */}
        <div className="border-t border-border p-1.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors ${collapsed ? "justify-center px-0" : ""}`}>
                <Avatar className="h-6 w-6">
                  <AvatarImage src={avatarUrl} />
                  <AvatarFallback className="text-[10px] bg-primary text-primary-foreground">{initials}</AvatarFallback>
                </Avatar>
                {!collapsed && <span className="truncate flex-1 text-left">{profileName || "User"}</span>}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-44">
              <DropdownMenuItem asChild>
                <Link to="/profile" className="flex items-center gap-2">
                  <UserCircle className="h-3.5 w-3.5" /> My Profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
                <LogOut className="h-3.5 w-3.5 mr-2" /> Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-border bg-card md:hidden">
        {mobileMainItems.map((item) => (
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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors ${
                mobileMoreItems.some((i) => pathname === i.path) || pathname === "/profile"
                  ? "text-primary"
                  : "text-muted-foreground"
              }`}
            >
              <MoreHorizontal className="h-5 w-5" />
              More
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="mb-2">
            {mobileMoreItems.map((item) => (
              <DropdownMenuItem key={item.path} asChild>
                <Link to={item.path} className="flex items-center gap-2">
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/profile" className="flex items-center gap-2">
                <UserCircle className="h-4 w-4" /> My Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
              <LogOut className="h-4 w-4 mr-2" /> Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>

      {/* Main content */}
      <main className="min-h-screen">
        <header className="sticky top-0 z-30 flex h-10 items-center justify-between border-b border-border bg-card/80 px-3 backdrop-blur-sm md:px-4 gap-3">
          <div className="flex items-center shrink-0 md:hidden">
            {logoUrl ? (
              <img src={logoUrl} alt={companyName} className="h-6 w-6 rounded object-contain mr-1.5" />
            ) : null}
            <h1 className="text-sm font-semibold text-foreground">{companyName}</h1>
          </div>
          <div className="hidden md:flex flex-1" />
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <TaskNotificationBell />
            <span className="text-xs text-muted-foreground">{profileName}</span>
          </div>
        </header>
        <div className="p-2 pb-16 md:p-3 md:pb-3">{children}</div>
      </main>
    </div>
  );
}
