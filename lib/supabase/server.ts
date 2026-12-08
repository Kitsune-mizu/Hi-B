import "server-only";
import dns from "node:dns";

try {
  dns.setDefaultResultOrder("ipv4first");
} catch {}

import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getServerSupabaseConfig } from "@/lib/env/server";

export async function createClient() {
  const cookieStore = await cookies();
  const config = getServerSupabaseConfig();

  return createServerClient(
    config.url,
    config.anonKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Cookie setting may fail during RSC render
          }
        },
      },
    },
  );
}

export function createAdminClient() {
  const config = getServerSupabaseConfig();

  return createSupabaseClient(
    config.url,
    config.serviceRoleKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}
