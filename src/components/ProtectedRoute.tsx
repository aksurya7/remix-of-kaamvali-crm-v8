import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Dev mode: bypass auth for development
const DEV_BYPASS_AUTH = true;

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(true);

  useEffect(() => {
    // In dev bypass mode, skip all auth checks
    if (DEV_BYPASS_AUTH) {
      setCheckingStatus(false);
      return;
    }

    if (user) {
      supabase
        .from("profiles")
        .select("status")
        .eq("id", user.id)
        .single()
        .then(({ data }) => {
          setProfileStatus(data?.status || "pending");
          setCheckingStatus(false);
        });
    } else if (!loading) {
      setCheckingStatus(false);
    }
  }, [user, loading]);

  // Dev bypass — keep login screen hidden, but wait for the dev admin session
  // so RLS-protected reads/writes do not run as anon.
  if (DEV_BYPASS_AUTH) {
    if (loading || !user) {
      return (
        <div className="flex min-h-screen items-center justify-center">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
        </div>
      );
    }

    return <>{children}</>;
  }

  if (loading || checkingStatus) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (profileStatus === "pending") {
    return <Navigate to="/pending" replace />;
  }

  if (profileStatus === "suspended") {
    return <Navigate to="/pending" replace />;
  }

  return <>{children}</>;
}
