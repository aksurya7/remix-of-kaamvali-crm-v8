import { MessageSquare } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function FloatingChatButton() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // Hide on the chat page itself
  if (pathname === "/chat") return null;

  return (
    <Button
      onClick={() => navigate("/chat")}
      size="icon"
      className="fixed bottom-24 right-4 z-50 h-14 w-14 rounded-full shadow-lg md:bottom-6 md:right-6"
    >
      <MessageSquare className="h-6 w-6" />
    </Button>
  );
}
