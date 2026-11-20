import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { logAuthActivity } from "@/app/actions/auth-validation";
import { getServerSupabaseConfig } from "@/lib/env/server";

// Enhanced error logging for middleware
function logMiddlewareError(context: string, error: any, additionalData?: any) {
  // Filter out "Auth session missing!" as it's expected for guest users
  if (error && error.message === "Auth session missing!") {
    return; // Don't log this as an error - it's normal for unauthenticated users
  }
  
  console.error(`[MiddlewareError][${context}]`, {
    message: error?.message,
    details: error?.details,
    hint: error?.hint,
    code: error?.code,
    stack: error?.stack,
    additionalData,
    timestamp: new Date().toISOString()
  });
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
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

    // IMPORTANT: getUser() must be called to refresh the auth session
    let user = null;
    let userError = null;
    
    try {
      const result = await supabase.auth.getUser();
      user = result.data.user;
      userError = result.error;
      
      if (userError) {
        // Filter out refresh token errors - they're expected when session expires
        if (userError.message !== "Invalid Refresh Token: Refresh Token Not Found" &&
            userError.message !== "Auth session missing!") {
          logMiddlewareError('updateSession', userError, { 
            context: 'getUser',
            pathname: request.nextUrl.pathname 
          });
        }
        // For refresh token errors, treat as no user
        if (userError.message === "Invalid Refresh Token: Refresh Token Not Found") {
          user = null;
          userError = null;
        }
      }
    } catch (error) {
      // Handle any unexpected errors from getUser()
      // Filter out refresh token errors
      if (error instanceof Error && error.message.includes("Refresh Token")) {
        user = null;
      } else {
        logMiddlewareError('updateSession', error, { 
          context: 'getUser_exception',
          pathname: request.nextUrl.pathname 
        });
      }
    }

    // Add session refresh headers for better persistence
    supabaseResponse.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    supabaseResponse.headers.set('Pragma', 'no-cache');
    supabaseResponse.headers.set('Expires', '0');

    const isVerified = !!user?.email_confirmed_at;
    const { pathname } = request.nextUrl;

    // Define path categories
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

    // ────────────────────────────────────────────────────────────────────────────
    // 1. Redirect unauthenticated or unverified users from protected routes
    // ────────────────────────────────────────────────────────────────────────────
    if ((isProtectedCustomerPath || isAdminPath || isPanelPath) && (!user || !isVerified) && !isAuthPath && !isPanelLoginPath) {
      const url = request.nextUrl.clone();

      // If logged in but not verified, redirect to a message or login with info
      if (user && !isVerified) {
        url.pathname = "/auth/login";
        url.searchParams.set("error", "unverified");
      } else {
        // Admin/Panel paths go to admin login, others to customer login
        url.pathname = (isAdminPath || isPanelPath) ? "/panel/login" : "/auth/login";
        url.searchParams.set("redirectTo", pathname);
      }

      return NextResponse.redirect(url);
    }

    // ────────────────────────────────────────────────────────────────────────────
    // 2. Admin role validation (efficient check with fallback)
    // ────────────────────────────────────────────────────────────────────────────
    // Skip role check for /admin/dashboard to allow redirect after login
    if ((isAdminPath || isPanelPath) && user && pathname !== "/admin/dashboard") {
      // Check app_metadata first (fastest, no DB query)
      const role = user.app_metadata?.role || user.user_metadata?.role;

      if (role !== "admin") {
        // Fallback: Check database only if metadata is missing
        try {
          const { data: userData, error } = await supabase
            .from("users")
            .select("role")
            .eq("id", user.id)
            .single();

          if (error) {
            logMiddlewareError('updateSession', error, {
              context: 'admin_role_check',
              userId: user.id,
              pathname
            });

            // If it's a schema error, redirect to login with error
            if (error.message?.includes('Database error querying schema')) {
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
              metadataRole: role
            });
            const url = request.nextUrl.clone();
            url.pathname = "/";
            url.searchParams.set("error", "unauthorized");
            return NextResponse.redirect(url);
          }
        } catch (dbError) {
          logMiddlewareError('updateSession', dbError, {
            context: 'admin_role_check_exception',
            userId: user.id,
            pathname
          });

          // On database error, redirect to login with error message
          const url = request.nextUrl.clone();
          url.pathname = "/panel/login";
          url.searchParams.set("error", "database_error");
          return NextResponse.redirect(url);
        }
      }
    }

    // ────────────────────────────────────────────────────────────────────────────
    // 3. Redirect authenticated users away from auth pages (except change-password)
    // ────────────────────────────────────────────────────────────────────────────
      if (
        isAuthPath &&
        user &&
        !pathname.includes("/logout") &&
        pathname !== "/auth/change-password" &&
        !isAuthCallbackPath &&
        !isPasswordResetPath &&
        !isForgotPasswordPath
        ) {
      const role = user.app_metadata?.role || user.user_metadata?.role;
      let userRole = role;

      if (!userRole) {
        try {
          const { data: userData } = await supabase
            .from("users")
            .select("role")
            .eq("id", user.id)
            .single();
          userRole = userData?.role;
          
          if (!userRole) {
            logMiddlewareError('updateSession', new Error('No role found for user'), { 
              userId: user.id,
              pathname,
              hasMetadata: !!role
            });
          }
        } catch (roleError) {
          logMiddlewareError('updateSession', roleError, { 
            context: 'user_role_check',
            userId: user.id,
            pathname 
          });
          // If we can't determine role, redirect to customer login as fallback
          const url = request.nextUrl.clone();
          url.pathname = "/auth/login";
          url.searchParams.set("error", "role_check_failed");
          return NextResponse.redirect(url);
        }
      }

      // Special case: if admin is on customer login page, redirect to admin dashboard
      if (userRole === "admin" && isAuthLoginPath) {
        const url = request.nextUrl.clone();
        url.pathname = "/admin/dashboard";
        return NextResponse.redirect(url);
      }

      const url = request.nextUrl.clone();
      url.pathname = userRole === "admin" ? "/admin/dashboard" : "/account";

      // If there was a redirectTo param, use it (unless it's an auth page)
      const redirectTo = request.nextUrl.searchParams.get("redirectTo");
      if (redirectTo && !redirectTo.startsWith("/auth")) {
        url.pathname = redirectTo;
      }

      return NextResponse.redirect(url);
    }

    // ────────────────────────────────────────────────────────────────────────────
    // 4. Return response with refreshed session cookies
    // ────────────────────────────────────────────────────────────────────────────
    return supabaseResponse;
    
  } catch (error) {
    logMiddlewareError('updateSession', error, { 
      context: 'middleware_main',
      pathname: request.nextUrl.pathname 
    });
    
    // On any middleware error, continue with normal response
    // This prevents breaking the entire app if there are auth issues
    return supabaseResponse;
  }
}
