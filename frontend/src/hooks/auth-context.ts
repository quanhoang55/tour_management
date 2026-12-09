import { createContext } from "react";
import type { Session } from "@supabase/supabase-js";

export const AuthContext = createContext<{ session: Session | null; loading: boolean; signIn: () => Promise<void>; signOut: () => Promise<void> }>({ session: null, loading: true, signIn: async () => {}, signOut: async () => {} });
