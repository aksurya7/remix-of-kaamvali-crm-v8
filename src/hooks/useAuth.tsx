import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";

const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours
const DEV_BYPASS_AUTH = true;
const DEV_AUTO_LOGIN = true;
const DEV_ADMIN_EMAIL = "admin@kaamvali.test";
const DEV_ADMIN_PASSWORD = "Test@1234";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const signOut = async () => {
    localStorage.removeItem("session_start");
    await supabase.auth.signOut();
  };

  const checkSessionAge = (currentSession: Session | null) => {
    if (!currentSession) return;
    const sessionStart = localStorage.getItem("session_start");
    if (sessionStart) {
      const elapsed = Date.now() - parseInt(sessionStart, 10);
      if (elapsed > SESSION_MAX_AGE_MS) {
        signOut();
        return;
      }
    }
  };

  useEffect(() => {
    // DEV_BYPASS_AUTH skips route guards, but we still need a real Supabase
    // session for RLS-protected tables to return data. Auto-login below runs
    // in any environment when DEV_AUTO_LOGIN is enabled.

    let bootstrapping = true;

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (bootstrapping && event === "INITIAL_SESSION") return;

        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);

        if (event === "SIGNED_IN") {
          if (!localStorage.getItem("session_start")) {
            localStorage.setItem("session_start", Date.now().toString());
          }
        }
        if (event === "SIGNED_OUT") {
          localStorage.removeItem("session_start");
        }

        checkSessionAge(session);
      }
    );

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session && import.meta.env.DEV && DEV_AUTO_LOGIN) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: DEV_ADMIN_EMAIL,
          password: DEV_ADMIN_PASSWORD,
        });

        if (error) {
          console.error("DEV auto-login failed:", error.message);
        }

        session = data.session ?? null;
      }
      bootstrapping = false;
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
      checkSessionAge(session);
    });

    // Check session age every minute
    const interval = setInterval(() => {
      checkSessionAge(session);
    }, 60_000);

    return () => {
      subscription.unsubscribe();
      clearInterval(interval);
    };
  }, []);

  return (
    <AuthContext.Provider value={{ user, session, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
