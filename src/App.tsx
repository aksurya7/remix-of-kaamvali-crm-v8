import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/ThemeProvider";
import { FieldOptionsProvider } from "@/hooks/useFieldOptions";
import { AuthProvider } from "@/hooks/useAuth";
import ProtectedRoute from "@/components/ProtectedRoute";
import RoleGuard from "@/components/RoleGuard";
import FloatingChatButton from "@/components/layout/FloatingChatButton";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Register from "./pages/Register";
import EditMaid from "./pages/EditMaid";
import MaidList from "./pages/MaidList";
import MaidProfile from "./pages/MaidProfile";
import Clients from "./pages/Clients";
import ClientProfile from "./pages/ClientProfile";
import ChatAssistant from "./pages/ChatAssistant";
import MaidImport from "./pages/MaidImport";
import ClientImport from "./pages/ClientImport";
import ImportExport from "./pages/ImportExport";
import AdminSettings from "./pages/AdminSettings";
import ActivityLogs from "./pages/ActivityLogs";
import PublicMaidProfile from "./pages/PublicMaidProfile";
import PublicClientProfile from "./pages/PublicClientProfile";
import MessageLogs from "./pages/MessageLogs";
import TrashBin from "./pages/TrashBin";
import Profile from "./pages/Profile";
import PendingApproval from "./pages/PendingApproval";
import NotFound from "./pages/NotFound";
import MatchEnginePage from "./pages/MatchEnginePage";
import Contracts from "./pages/Contracts";
import Explorer from "./pages/Explorer";
import Tasks from "./pages/Tasks";
import Replacements from "./pages/Replacements";
import RemindersActivity from "./pages/RemindersActivity";
import QACenter from "./pages/QACenter";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <AuthProvider>
        <FieldOptionsProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <Routes>
                {/* Public routes */}
                <Route path="/login" element={<Login />} />
                <Route path="/pending" element={<PendingApproval />} />
                <Route path="/share/maid/:id" element={<PublicMaidProfile />} />
                <Route path="/share/client/:id" element={<PublicClientProfile />} />

                {/* Protected routes */}
                <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                <Route path="/register" element={<ProtectedRoute><Register /></ProtectedRoute>} />
                <Route path="/maids" element={<ProtectedRoute><MaidList /></ProtectedRoute>} />
                <Route path="/maid/:id" element={<ProtectedRoute><MaidProfile /></ProtectedRoute>} />
                <Route path="/maid/:id/edit" element={<ProtectedRoute><EditMaid /></ProtectedRoute>} />
                <Route path="/clients" element={<ProtectedRoute><Clients /></ProtectedRoute>} />
                <Route path="/client/:id" element={<ProtectedRoute><ClientProfile /></ProtectedRoute>} />
                <Route path="/chat" element={<ProtectedRoute><ChatAssistant /></ProtectedRoute>} />
                <Route path="/upload" element={<ProtectedRoute><RoleGuard allow={["admin", "manager_head", "manager"]}><ImportExport /></RoleGuard></ProtectedRoute>} />
                <Route path="/import-export" element={<ProtectedRoute><RoleGuard allow={["admin", "manager_head", "manager"]}><ImportExport /></RoleGuard></ProtectedRoute>} />
                <Route path="/import/maids" element={<ProtectedRoute><RoleGuard allow={["admin", "manager_head", "manager"]}><MaidImport /></RoleGuard></ProtectedRoute>} />
                <Route path="/import/clients" element={<ProtectedRoute><RoleGuard allow={["admin", "manager_head", "manager"]}><ClientImport /></RoleGuard></ProtectedRoute>} />
                <Route path="/admin/settings" element={<ProtectedRoute><AdminSettings /></ProtectedRoute>} />
                <Route path="/admin/logs" element={<ProtectedRoute><ActivityLogs /></ProtectedRoute>} />
                <Route path="/admin/messages" element={<ProtectedRoute><MessageLogs /></ProtectedRoute>} />
                <Route path="/admin/trash" element={<ProtectedRoute><TrashBin /></ProtectedRoute>} />
                <Route path="/match-engine" element={<ProtectedRoute><MatchEnginePage /></ProtectedRoute>} />
                <Route path="/contracts" element={<ProtectedRoute><Contracts /></ProtectedRoute>} />
                <Route path="/explorer" element={<ProtectedRoute><Explorer /></ProtectedRoute>} />
                <Route path="/tasks" element={<ProtectedRoute><Tasks /></ProtectedRoute>} />
                <Route path="/replacements" element={<ProtectedRoute><Replacements /></ProtectedRoute>} />
                <Route path="/admin/reminders" element={<ProtectedRoute><RemindersActivity /></ProtectedRoute>} />
                <Route path="/qa-center" element={<ProtectedRoute><RoleGuard allow={["admin"]}><QACenter /></RoleGuard></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                <Route path="*" element={<NotFound />} />
              </Routes>
              <FloatingChatButton />
            </BrowserRouter>
          </TooltipProvider>
        </FieldOptionsProvider>
      </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
