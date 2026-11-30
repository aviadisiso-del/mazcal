import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** האם הוגדרו כתובת הפרויקט ומפתח ה-anon ב-.env.local. */
export const isSupabaseConfigured = Boolean(url && anonKey);

const client: SupabaseClient<Database> | null = isSupabaseConfigured
  ? createClient<Database>(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: "pkce",
        storageKey: "mazcal.auth",
      },
      global: {
        headers: { "x-application-name": "mazcal" },
      },
    })
  : null;

export function getSupabase(): SupabaseClient<Database> {
  if (!client) {
    throw new Error(
      "Supabase לא מוגדר. צריך למלא את VITE_SUPABASE_URL ואת VITE_SUPABASE_ANON_KEY בקובץ .env.local.",
    );
  }
  return client;
}

export type MazcalClient = SupabaseClient<Database>;
