import { Navigate, useLocation } from "react-router";

import { AppShell } from "@/components/layout/AppShell";
import { SetupNeededPage } from "@/features/auth/SetupNeededPage";
import { Splash } from "@/features/auth/Splash";
import { useAuth } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/client";

/** כל המסכים של האפליקציה יושבים מאחורי כניסה. */
export function ProtectedLayout() {
  const { session, loading } = useAuth();
  const location = useLocation();

  if (!isSupabaseConfigured) return <SetupNeededPage />;
  if (loading) return <Splash />;
  if (!session) return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />;

  return <AppShell />;
}
