import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";

const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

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
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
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
      // DEV: auto-login as admin so RLS-protected reads work while DEV_BYPASS_AUTH is on.
      if (!session && import.meta.env.DEV) {
        const { data } = await supabase.auth.signInWithPassword({
          email: "admin@kaamvali.test",
          password: "Test@1234",
        });
        session = data.session ?? null;
      }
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
