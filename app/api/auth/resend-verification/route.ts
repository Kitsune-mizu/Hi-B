import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logAuthActivity } from "@/app/actions/auth-validation";

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email) {
      return NextResponse.json(
        { error: "Email is required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Database configuration error" },
        { status: 500 }
      );
    }

    // Get the origin for redirect URL
    const origin = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    // Resend verification email using Supabase's built-in function
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.toLowerCase().trim(),
      options: {
        emailRedirectTo: `${origin}/auth/callback`,
      },
    });

    if (error) {
      console.error("Resend verification error:", error);
      
      // Log the resend attempt
      await logAuthActivity(email, "verification_failure", {
        errorMessage: error.message,
        action: "resend",
      });

      return NextResponse.json(
        { error: error.message || "Failed to resend verification email" },
        { status: 400 }
      );
    }

    // Log successful resend
    await logAuthActivity(email, "verification_success", {
      action: "resend",
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json(
      { success: true, message: "Verification email sent" },
      { status: 200 }
    );
  } catch (err) {
    console.error("Resend verification error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
