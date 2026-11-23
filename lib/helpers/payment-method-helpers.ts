import { NextResponse } from "next/server";
import type { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export async function resetUserDefaultPaymentMethod(
  supabase: SupabaseServerClient,
  userId: string,
): Promise<NextResponse | null> {
  const { error } = await supabase
    .from("saved_payment_methods")
    .update({ is_default: false })
    .eq("user_id", userId);

  if (!error) {
    return null;
  }

  console.error("RESET DEFAULT PAYMENT ERROR:", error);

  return NextResponse.json(
    {
      error: error.message,
      details: error.details,
      hint: error.hint,
      code: error.code,
    },
    { status: 400 },
  );
}