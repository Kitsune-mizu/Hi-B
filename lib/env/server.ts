/**
- Server Environment Variables (Server-side only)
- Contains all environment variables including service role key
- Uses runtime validation to avoid module evaluation issues
 */

import { z } from "zod";

const serverEnvSchema = z.object({
  // Supabase Configuration (Server-side)
  NEXT_PUBLIC_SUPABASE_URL: z.string().min(1, "Supabase URL is required"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1, "Supabase anon key is required"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, "Supabase service role key is required"),

  // Application Configuration
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  // Payment Gateway Configuration (Stripe Sandbox / Production)
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  // Optional: Analytics
  VERCEL_ANALYTICS_ID: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

function getServerEnv(): ServerEnv {
  const result = serverEnvSchema.safeParse(process.env);

  if (!result.success) {
    const missingVars = result.error.issues
      .map((err) => `${err.path.join(".")}: ${err.message}`)
      .join("\n");
    throw new Error(
      `Server environment validation failed:\n${missingVars}\n\nPlease check your .env.local file.`,
    );
  }

  return result.data;
}

export function getServerSupabaseConfig() {
  const env = getServerEnv();
  return {
    url: env.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
  };
}
