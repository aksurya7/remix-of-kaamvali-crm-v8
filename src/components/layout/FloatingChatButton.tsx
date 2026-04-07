import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";

export default function FloatingChatButton() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  if (pathname === "/chat" || pathname.startsWith("/share/")) return null;

  return (
    <Button
      onClick={() => navigate("/chat")}
      size="icon"
      className="fixed bottom-24 right-4 z-50 h-14 w-14 rounded-full shadow-lg md:bottom-6 md:right-6 bg-gradient-to-br from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 border-2 border-primary-foreground/20"
      title="Genie Assistant"
    >
      <Sparkles className="h-6 w-6 text-primary-foreground" />
    </Button>
  );
}
