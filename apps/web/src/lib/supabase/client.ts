"use client";
import { createBrowserClient } from "@supabase/ssr";

/** Cliente para componentes do browser (respeita o RLS). */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
