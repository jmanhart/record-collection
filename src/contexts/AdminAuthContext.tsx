import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "../services/supabase";
import { AdminAuthContext } from "./adminAuthContextDefinition";

// Signups are disabled in Supabase Auth, so any session is the owner;
// RLS (public.is_owner()) is the actual write boundary.
export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setIsAdmin(!!session);
      setIsLoading(false);
      // Owner-only rows (e.g. nfc_tags) appear/disappear with the session.
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        queryClient.invalidateQueries();
      }
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  const sendMagicLink = async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: window.location.href },
    });
    if (error) throw error;
  };

  const logout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return (
    <AdminAuthContext.Provider value={{ isAdmin, isLoading, sendMagicLink, logout }}>
      {children}
    </AdminAuthContext.Provider>
  );
}
