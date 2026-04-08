import { useNavigate, useLocation } from "react-router-dom";
import { useTheme } from "@/components/ThemeProvider";

export default function FloatingChatButton() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { primaryColor } = useTheme();

  // Hide on chat page, public share pages, and login/pending
  if (pathname === "/chat" || pathname.startsWith("/share/") || pathname === "/login" || pathname === "/pending") return null;

  return (
    <button
      onClick={() => navigate("/chat")}
      className="fixed bottom-20 right-3 z-50 flex h-14 w-14 items-center justify-center rounded-full shadow-lg transition-transform hover:scale-110 active:scale-95 md:bottom-6 md:right-6 border-2 border-background/30"
      style={{ background: `linear-gradient(135deg, ${primaryColor}, ${primaryColor}dd)` }}
      title="Genie Assistant"
    >
      <span className="text-2xl">🧞</span>
    </button>
  );
}
