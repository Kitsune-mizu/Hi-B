import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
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

    // Check if user exists using admin client
    const adminSupabase = createAdminClient();
    if (!adminSupabase) {
      return NextResponse.json(
        { error: "Database configuration error" },
        { status: 500 }
      );
    }

    const { data: users, error: usersError } = await adminSupabase.auth.admin.listUsers();
    if (usersError) {
      return NextResponse.json(
        { error: "Failed to check user status" },
        { status: 500 }
      );
    }

    const user = users.users.find((u: any) => u.email === email.toLowerCase().trim());
    if (!user) {
      return NextResponse.json(
        { error: "No account found with this email address. Please sign up first." },
        { status: 404 }
      );
    }

    // Check if user is already verified
    if (user.email_confirmed_at) {
      return NextResponse.json(
        { error: "This email has already been verified. Please log in." },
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
    const origin = process.env.NEXT_PUBLIC_APP_URL;

    if (!origin) {
      throw new Error("NEXT_PUBLIC_APP_URL is missing");
    }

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
