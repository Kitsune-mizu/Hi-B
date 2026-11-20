import { z } from "zod";

const clientEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL:
    z.string().min(1, "Supabase URL is required"),

  NEXT_PUBLIC_SUPABASE_ANON_KEY:
    z.string().min(1, "Supabase anon key is required"),
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;

export function getClientEnv(): ClientEnv {
  const result = clientEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL:
      process.env.NEXT_PUBLIC_SUPABASE_URL,

    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });

  if (!result.success) {
    console.error(z.treeifyError(result.error));

    throw new Error(
      "Client environment validation failed."
    );
  }

  return result.data;
}

export function getClientSupabaseConfig() {
  const env = getClientEnv();

  return {
    url: env.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}