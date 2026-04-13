import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, UserPlus, Search, Users, Settings, MessageSquare, Upload, Activity, MoreHorizontal, MessageCircle, Trash2, LogOut, UserCircle, FileText, Compass, ClipboardList, RefreshCw } from "lucide-react";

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

const navItems = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/register", label: "Add Maid", icon: UserPlus },
  { path: "/maids", label: "Maids", icon: Search },
  { path: "/clients", label: "Clients", icon: Users },
  { path: "/contracts", label: "Contracts", icon: FileText },
  { path: "/explorer", label: "Explorer", icon: Compass },
  { path: "/tasks", label: "Tasks", icon: ClipboardList },
  { path: "/replacements", label: "Replacements", icon: RefreshCw },
  { path: "/chat", label: "Genie", icon: MessageSquare },
  { path: "/upload", label: "Upload", icon: Upload },
  { path: "/admin/logs", label: "Logs", icon: Activity },
  { path: "/admin/messages", label: "Messages", icon: MessageCircle },
  { path: "/admin/trash", label: "Trash", icon: Trash2 },
  { path: "/admin/settings", label: "Settings", icon: Settings },
];

const mobileMainItems = navItems.slice(0, 4);
const mobileMoreItems = navItems.slice(4);

export default function AppLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { logoUrl, companyName } = useTheme();
  const { user, signOut } = useAuth();
  const [profileName, setProfileName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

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

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0 md:pl-56">
      {/* Desktop sidebar */}
      <aside className="fixed left-0 top-0 z-40 hidden h-full w-56 border-r border-border bg-card md:flex md:flex-col">
        <div className="flex h-14 items-center gap-2 border-b border-border px-4">
          {logoUrl ? (
            <img src={logoUrl} alt={companyName} className="h-8 w-8 rounded object-contain" />
          ) : (
            <span className="text-xl">🧹</span>
          )}
          <span className="font-bold text-foreground truncate">{companyName}</span>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3 overflow-y-auto">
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

        {/* User section at bottom */}
        <div className="border-t border-border p-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                <Avatar className="h-7 w-7">
                  <AvatarImage src={avatarUrl} />
                  <AvatarFallback className="text-xs bg-primary text-primary-foreground">{initials}</AvatarFallback>
                </Avatar>
                <span className="truncate flex-1 text-left">{profileName || "User"}</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-48">
              <DropdownMenuItem asChild>
                <Link to="/profile" className="flex items-center gap-2">
                  <UserCircle className="h-4 w-4" /> My Profile
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
                <LogOut className="h-4 w-4 mr-2" /> Logout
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
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card/80 px-4 backdrop-blur-sm md:px-6 gap-4">
          <div className="flex items-center shrink-0">
            {logoUrl ? (
              <img src={logoUrl} alt={companyName} className="h-7 w-7 rounded object-contain mr-2" />
            ) : null}
            <h1 className="text-lg font-semibold text-foreground">{companyName}</h1>
          </div>
          <div className="hidden md:flex flex-1" />
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <span className="text-sm text-muted-foreground">{profileName}</span>
          </div>
        </header>
        <div className="p-4 pb-20 md:p-6 md:pb-6">{children}</div>
      </main>
    </div>
  );
}
