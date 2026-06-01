import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAuthActivity } from "@/app/actions/auth-validation";

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { error: "Email is required" },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
      return NextResponse.json(
        { error: "Invalid email address" },
        { status: 400 }
      );
    }

    const origin = process.env.NEXT_PUBLIC_APP_URL;

    if (!origin) {
      console.error("NEXT_PUBLIC_APP_URL is missing");

      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      );
    }

    const adminSupabase = createAdminClient();

    if (!adminSupabase) {
      return NextResponse.json(
        { error: "Database configuration error" },
        { status: 500 }
      );
    }

    const { data: users, error: usersError } =
      await adminSupabase.auth.admin.listUsers();

    if (usersError) {
      console.error("Failed to check user status:", usersError);

      return NextResponse.json(
        { error: "Unable to process request" },
        { status: 500 }
      );
    }

    const user = users.users.find(
      (u: any) => u.email?.toLowerCase() === normalizedEmail
    );

    // Anti-enumeration:
    // Selalu return sukses walaupun email tidak ditemukan
    if (!user) {
      return NextResponse.json(
        {
          success: true,
          message:
            "If an account exists and requires verification, a verification email has been sent.",
        },
        { status: 200 }
      );
    }

    // Jika sudah verified, tetap return sukses agar tidak membocorkan status akun
    if (user.email_confirmed_at) {
      return NextResponse.json(
        {
          success: true,
          message:
            "If an account exists and requires verification, a verification email has been sent.",
        },
        { status: 200 }
      );
    }

    const supabase = await createClient();

    if (!supabase) {
      return NextResponse.json(
        { error: "Database configuration error" },
        { status: 500 }
      );
    }

    const { error } = await supabase.auth.resend({
      type: "signup",
      email: normalizedEmail,
      options: {
        emailRedirectTo: `${origin}/auth/callback`,
      },
    });

    if (error) {
      console.error("Resend verification error:", error);

      await logAuthActivity(normalizedEmail, "verification_failure", {
        action: "resend",
        errorMessage: error.message,
      });

      // Jangan expose error detail ke client
      return NextResponse.json(
        {
          success: true,
          message:
            "If an account exists and requires verification, a verification email has been sent.",
        },
        { status: 200 }
      );
    }

    await logAuthActivity(normalizedEmail, "verification_success", {
      action: "resend",
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json(
      {
        success: true,
        message:
          "If an account exists and requires verification, a verification email has been sent.",
      },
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