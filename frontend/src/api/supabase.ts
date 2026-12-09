import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_KEY) as string | undefined;

export const isSupabaseConfigured = Boolean(url && anonKey);
export const supabase = createClient(url || "https://placeholder.supabase.co", anonKey || "placeholder-anon-key");

export async function signInWithGoogle() {
  if (!isSupabaseConfigured) throw new Error("Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env");
  return supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
}
