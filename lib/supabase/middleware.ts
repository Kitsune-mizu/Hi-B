import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { logAuthActivity } from "@/app/actions/auth-validation";
import { getServerSupabaseConfig } from "@/lib/env/server";
import { getSafeRedirectPath } from "@/lib/helpers/auth-redirect";

function logMiddlewareError(context: string, error: unknown, additionalData?: Record<string, unknown>) {
  const errObj = error as { message?: string; details?: string; hint?: string; code?: string; stack?: string } | null;
  if (errObj?.message === "Auth session missing!") {
    return;
  }

  console.error(`[MiddlewareError][${context}]`, {
    message: errObj?.message,
    details: errObj?.details,
    hint: errObj?.hint,
    code: errObj?.code,
    stack: errObj?.stack,
    additionalData,
    timestamp: new Date().toISOString(),
  });
}

export async function updateSession(request: NextRequest) {
  const supabaseResponse = NextResponse.next({
    request,
  });

  try {
    const config = getServerSupabaseConfig();
    const supabase = createServerClient(
      config.url,
      config.anonKey,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options),
            );
          },
        },
      },
    );

    let user = null;

    try {
      const result = await supabase.auth.getUser();
      user = result.data.user;
      const userError = result.error;

      if (userError) {
        if (
          userError.message !== "Invalid Refresh Token: Refresh Token Not Found" &&
          userError.message !== "Auth session missing!"
        ) {
          logMiddlewareError("updateSession", userError, {
            context: "getUser",
            pathname: request.nextUrl.pathname,
          });
        }
        if (userError.message === "Invalid Refresh Token: Refresh Token Not Found") {
          user = null;
        }
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes("Refresh Token")) {
        user = null;
      } else {
        logMiddlewareError("updateSession", error, {
          context: "getUser_exception",
          pathname: request.nextUrl.pathname,
        });
      }
    }

    supabaseResponse.headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
    supabaseResponse.headers.set("Pragma", "no-cache");
    supabaseResponse.headers.set("Expires", "0");

    const isVerified = !!user?.email_confirmed_at;
    const { pathname } = request.nextUrl;

    const isAdminPath = pathname.startsWith("/admin");
    const isAuthPath = pathname.startsWith("/auth");
    const isAuthCallbackPath = pathname === "/auth/callback";
    const isPasswordResetPath = pathname === "/auth/reset-password";
    const isForgotPasswordPath = pathname === "/auth/forgot-password";
    const isPanelPath = pathname.startsWith("/panel");
    const isPanelLoginPath = pathname === "/panel/login";
    const isAuthLoginPath = pathname === "/auth/login";
    const isProtectedCustomerPath =
      pathname.startsWith("/account") ||
      pathname.startsWith("/cart") ||
      pathname.startsWith("/checkout");

    // 1. Redirect unauthenticated or unverified users from protected routes
    if (
      (isProtectedCustomerPath || isAdminPath || isPanelPath) &&
      (!user || !isVerified) &&
      !isAuthPath &&
      !isPanelLoginPath
    ) {
      const url = request.nextUrl.clone();

      if (user && !isVerified) {
        url.pathname = "/auth/login";
        url.searchParams.set("error", "unverified");
      } else {
        url.pathname = isAdminPath || isPanelPath ? "/panel/login" : "/auth/login";
        url.searchParams.set("redirectTo", pathname);
      }

      return NextResponse.redirect(url);
    }

    // 2. Admin role validation using trusted database profile
    if ((isAdminPath || (isPanelPath && !isPanelLoginPath)) && user && isVerified) {
      try {
        const { data: userData, error } = await supabase
          .from("users")
          .select("role")
          .eq("id", user.id)
          .single();

        if (error) {
          logMiddlewareError("updateSession", error, {
            context: "admin_role_check",
            userId: user.id,
            pathname,
          });

          if (error.message?.includes("Database error querying schema")) {
            const url = request.nextUrl.clone();
            url.pathname = "/panel/login";
            url.searchParams.set("error", "database_error");
            return NextResponse.redirect(url);
          }
        }

        if (error || userData?.role !== "admin") {
          await logAuthActivity(user.email || "unknown", "role_mismatch", {
            userAgent: request.headers.get("user-agent") || "unknown",
            page: pathname,
            reason: "unauthorized-admin-access",
            role: userData?.role,
          });
          const url = request.nextUrl.clone();
          url.pathname = "/";
          url.searchParams.set("error", "unauthorized");
          return NextResponse.redirect(url);
        }
      } catch (dbError) {
        logMiddlewareError("updateSession", dbError, {
          context: "admin_role_check_exception",
          userId: user.id,
          pathname,
        });

        const url = request.nextUrl.clone();
        url.pathname = "/panel/login";
        url.searchParams.set("error", "database_error");
        return NextResponse.redirect(url);
      }
    }

    // 3. Redirect verified authenticated users away from auth pages
    if (
      isAuthPath &&
      user &&
      isVerified &&
      !pathname.includes("/logout") &&
      pathname !== "/auth/change-password" &&
      !isAuthCallbackPath &&
      !isPasswordResetPath &&
      !isForgotPasswordPath
    ) {
      let userRole: string | null = null;

      try {
        const { data: userData } = await supabase
          .from("users")
          .select("role")
          .eq("id", user.id)
          .single();
        userRole = userData?.role ?? null;

        if (!userRole) {
          logMiddlewareError("updateSession", new Error("No role found for user"), {
            userId: user.id,
            pathname,
          });
        }
      } catch (roleError) {
        logMiddlewareError("updateSession", roleError, {
          context: "user_role_check",
          userId: user.id,
          pathname,
        });
        const url = request.nextUrl.clone();
        url.pathname = "/auth/login";
        url.searchParams.set("error", "role_check_failed");
        return NextResponse.redirect(url);
      }

      if (userRole === "admin" && isAuthLoginPath) {
        const url = request.nextUrl.clone();
        url.pathname = "/admin/dashboard";
        return NextResponse.redirect(url);
      }

      const defaultDestination = userRole === "admin" ? "/admin/dashboard" : "/account";
      const rawRedirect = request.nextUrl.searchParams.get("redirectTo");
      const safeDestination =
        rawRedirect && !rawRedirect.startsWith("/auth")
          ? getSafeRedirectPath(rawRedirect, defaultDestination)
          : defaultDestination;

      return NextResponse.redirect(new URL(safeDestination, request.url));
    }

    return supabaseResponse;
  } catch (error) {
    logMiddlewareError("updateSession", error, {
      context: "middleware_main",
      pathname: request.nextUrl.pathname,
    });

    return supabaseResponse;
  }
}
