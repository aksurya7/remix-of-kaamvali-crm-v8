import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/ThemeProvider";
import { FieldOptionsProvider } from "@/hooks/useFieldOptions";
import FloatingChatButton from "@/components/layout/FloatingChatButton";
import Dashboard from "./pages/Dashboard";
import Register from "./pages/Register";
import EditMaid from "./pages/EditMaid";
import MaidList from "./pages/MaidList";
import MaidProfile from "./pages/MaidProfile";
import Clients from "./pages/Clients";
import ChatAssistant from "./pages/ChatAssistant";
import BulkUpload from "./pages/BulkUpload";
import AdminSettings from "./pages/AdminSettings";
import ActivityLogs from "./pages/ActivityLogs";
import PublicMaidProfile from "./pages/PublicMaidProfile";
import PublicClientProfile from "./pages/PublicClientProfile";
import MessageLogs from "./pages/MessageLogs";
import TrashBin from "./pages/TrashBin";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <FieldOptionsProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/register" element={<Register />} />
            <Route path="/maids" element={<MaidList />} />
            <Route path="/maid/:id" element={<MaidProfile />} />
            <Route path="/maid/:id/edit" element={<EditMaid />} />
            <Route path="/clients" element={<Clients />} />
            <Route path="/chat" element={<ChatAssistant />} />
            <Route path="/upload" element={<BulkUpload />} />
            <Route path="/admin/settings" element={<AdminSettings />} />
            <Route path="/admin/logs" element={<ActivityLogs />} />
            <Route path="/admin/messages" element={<MessageLogs />} />
            <Route path="/admin/trash" element={<TrashBin />} />
            <Route path="/share/maid/:id" element={<PublicMaidProfile />} />
            <Route path="/share/client/:id" element={<PublicClientProfile />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          <FloatingChatButton />
        </BrowserRouter>
      </TooltipProvider>
      </FieldOptionsProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
