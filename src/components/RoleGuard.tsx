import { ReactNode, useEffect } from "react";
import { Navigate } from "react-router-dom";
import { useUserRole, AppRole } from "@/hooks/useUserRole";
import { toast } from "@/hooks/use-toast";

interface RoleGuardProps {
  allow: AppRole[];
  children: ReactNode;
  redirectTo?: string;
}

export default function RoleGuard({ allow, children, redirectTo = "/dashboard" }: RoleGuardProps) {
  const { role, loading } = useUserRole();
  const allowed = allow.includes(role);

  useEffect(() => {
    if (!loading && !allowed) {
      toast({
        title: "Access denied",
        description: "You do not have permission to access this page.",
        variant: "destructive",
      });
    }
  }, [loading, allowed]);

  if (loading) return null;
  if (!allowed) return <Navigate to={redirectTo} replace />;
  return <>{children}</>;
}
