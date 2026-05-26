import { lazy, Suspense } from "react";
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

const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Register = lazy(() => import("./pages/Register"));
// EditMaid page removed — Phase B canonical inline editing
const MaidList = lazy(() => import("./pages/MaidList"));
const MaidProfile = lazy(() => import("./pages/MaidProfile"));
const Clients = lazy(() => import("./pages/Clients"));
const ClientProfile = lazy(() => import("./pages/ClientProfile"));
const ChatAssistant = lazy(() => import("./pages/ChatAssistant"));
const MaidImport = lazy(() => import("./pages/MaidImport"));
const ClientImport = lazy(() => import("./pages/ClientImport"));
const ImportExport = lazy(() => import("./pages/ImportExport"));
const AdminSettings = lazy(() => import("./pages/AdminSettings"));
const ActivityLogs = lazy(() => import("./pages/ActivityLogs"));
const PublicMaidProfile = lazy(() => import("./pages/PublicMaidProfile"));
const PublicShareProfile = lazy(() => import("./pages/PublicShareProfile"));
const PublicClientProfile = lazy(() => import("./pages/PublicClientProfile"));
const MessageLogs = lazy(() => import("./pages/MessageLogs"));
const TrashBin = lazy(() => import("./pages/TrashBin"));
const Profile = lazy(() => import("./pages/Profile"));
const PendingApproval = lazy(() => import("./pages/PendingApproval"));
const NotFound = lazy(() => import("./pages/NotFound"));
const MatchEnginePage = lazy(() => import("./pages/MatchEnginePage"));
const Contracts = lazy(() => import("./pages/Contracts"));
const ContractProfile = lazy(() => import("./pages/ContractProfile"));

const Explorer = lazy(() => import("./pages/Explorer"));
const Tasks = lazy(() => import("./pages/Tasks"));
const Replacements = lazy(() => import("./pages/Replacements"));
const RemindersActivity = lazy(() => import("./pages/RemindersActivity"));
const QACenter = lazy(() => import("./pages/QACenter"));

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
              <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>}>
                <Routes>
                  {/* Public routes */}
                  <Route path="/login" element={<Login />} />
                  <Route path="/pending" element={<PendingApproval />} />
                  <Route path="/share/maid/:id" element={<PublicMaidProfile />} />
                  <Route path="/p/:handle" element={<PublicShareProfile />} />
                  <Route path="/share/client/:id" element={<PublicClientProfile />} />

                  {/* Protected routes */}
                  <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                  <Route path="/register" element={<ProtectedRoute><Register /></ProtectedRoute>} />
                  <Route path="/maids" element={<ProtectedRoute><MaidList /></ProtectedRoute>} />
                  <Route path="/maid/:id" element={<ProtectedRoute><MaidProfile /></ProtectedRoute>} />
                  {/* /maid/:id/edit removed — inline editing on /maid/:id */}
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
                  <Route path="/contract/:id" element={<ProtectedRoute><ContractProfile /></ProtectedRoute>} />

                  <Route path="/explorer" element={<ProtectedRoute><Explorer /></ProtectedRoute>} />
                  <Route path="/tasks" element={<ProtectedRoute><Tasks /></ProtectedRoute>} />
                  <Route path="/replacements" element={<ProtectedRoute><Replacements /></ProtectedRoute>} />
                  <Route path="/admin/reminders" element={<ProtectedRoute><RemindersActivity /></ProtectedRoute>} />
                  <Route path="/qa-center" element={<ProtectedRoute><RoleGuard allow={["admin"]}><QACenter /></RoleGuard></ProtectedRoute>} />
                  <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
                <FloatingChatButton />
              </Suspense>
            </BrowserRouter>
          </TooltipProvider>
        </FieldOptionsProvider>
      </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
