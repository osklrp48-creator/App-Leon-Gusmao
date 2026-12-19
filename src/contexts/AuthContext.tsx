import type { Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { RECOVERY_KEY, supabase } from "../lib/supabaseClient";

interface AuthContextValue {
  session: Session | null;
  loading: boolean;
  /** true enquanto o usuário veio de um link de redefinição e ainda não criou a nova senha. */
  recovering: boolean;
  finishRecovery: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(() => sessionStorage.getItem(RECOVERY_KEY) === "1");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
      // O app usa rotas no hash (#/agenda); tira os tokens do link de e-mail da URL.
      if (/access_token=|error_description=|type=recovery/.test(window.location.hash)) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      if (event === "PASSWORD_RECOVERY") {
        sessionStorage.setItem(RECOVERY_KEY, "1");
        setRecovering(true);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const finishRecovery = () => {
    sessionStorage.removeItem(RECOVERY_KEY);
    setRecovering(false);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ session, loading, recovering, finishRecovery, signOut }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}
