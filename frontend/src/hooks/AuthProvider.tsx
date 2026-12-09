import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { signInWithGoogle, supabase } from "../api/supabase";
import { AuthContext } from "./auth-context";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false); }).catch(() => setLoading(false));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);
  return <AuthContext.Provider value={{ session, loading, signIn: async () => { await signInWithGoogle(); }, signOut: async () => { await supabase.auth.signOut(); } }}>{children}</AuthContext.Provider>;
}
