import { redirect } from "next/navigation";

interface LegacyVerifyEmailPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LegacyVerifyEmailPage({
  searchParams,
}: LegacyVerifyEmailPageProps) {
  const resolved = await searchParams;
  const query = new URLSearchParams();

  for (const key of ["success", "error", "error_description", "email"]) {
    const value = resolved[key];
    if (typeof value === "string" && value.trim()) {
      query.set(key, value);
    }
  }

  const suffix = query.toString();
  redirect(suffix ? `/auth/verify-email?${suffix}` : "/auth/verify-email");
}
