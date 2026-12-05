import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { logAuthActivity } from "@/app/actions/auth-validation";
import { getServerSupabaseConfig } from "@/lib/env/server";
import { getSafeRedirectPath } from "@/lib/helpers/auth-redirect";
import {
  classifyError,
  isTransientBackendError,
} from "@/lib/errors/error-classifier";
import { logClassifiedError } from "@/lib/errors/error-logger";

function hasSupabaseSessionCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some(
      (cookie) =>
        cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token"),
    );
}

export interface UpdateSessionOptions {
  requestHeaders?: Headers;
}

export async function updateSession(
  request: NextRequest,
  options?: UpdateSessionOptions,
) {
  const supabaseResponse = options?.requestHeaders
    ? NextResponse.next({
        request: {
          headers: options.requestHeaders,
        },
      })
    : NextResponse.next({
        request,
      });

  try {
    const config = getServerSupabaseConfig();
    const supabase = createServerClient(config.url, config.anonKey, {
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
    });

    const routePath = request.nextUrl.pathname;
    const hasSessionCookie = hasSupabaseSessionCookie(request);
    const isNoCookieAdminPath = routePath.startsWith("/admin");
    const isNoCookiePanelPath = routePath.startsWith("/panel");
    const isNoCookieAuthPath = routePath.startsWith("/auth");
    const isNoCookiePanelLogin = routePath === "/panel/login";
    const isNoCookieCustomerPath =
      routePath.startsWith("/account") ||
      routePath.startsWith("/cart") ||
      routePath.startsWith("/checkout");

    if (!hasSessionCookie) {
      supabaseResponse.headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
      supabaseResponse.headers.set("Pragma", "no-cache");
      supabaseResponse.headers.set("Expires", "0");

      if (
        (isNoCookieAdminPath || isNoCookiePanelPath || isNoCookieCustomerPath) &&
        !isNoCookieAuthPath &&
        !isNoCookiePanelLogin
      ) {
        const url = request.nextUrl.clone();
        url.pathname = isNoCookieAdminPath || isNoCookiePanelPath
          ? "/panel/login"
          : "/auth/login";
        const requestedPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
        url.searchParams.set("redirectTo", requestedPath);
        return NextResponse.redirect(url);
      }

      return supabaseResponse;
    }

    const requiresUserRecord =
      routePath.startsWith("/admin") ||
      routePath.startsWith("/panel") ||
      routePath.startsWith("/account") ||
      routePath.startsWith("/cart") ||
      routePath.startsWith("/checkout") ||
      routePath.startsWith("/auth");

    if (!requiresUserRecord) {
      let claimsTransientError = false;
      try {
        const { error: claimsError } = await supabase.auth.getClaims();
        if (claimsError) {
          const classified = classifyError(claimsError);
          if (classified.isTransient) {
            claimsTransientError = true;
          } else if (
            classified.code !== "SESSION_EXPIRED" &&
            classified.code !== "UNAUTHENTICATED"
          ) {
            logClassifiedError(claimsError, {
              context: "middleware:getClaims",
              metadata: { pathname: routePath },
            });
          }
        }
      } catch (claimsException) {
        const classified = classifyError(claimsException);
        if (classified.isTransient) {
          claimsTransientError = true;
        } else {
          logClassifiedError(claimsException, {
            context: "middleware:getClaims_exception",
            metadata: { pathname: routePath },
          });
        }
      }

      if (claimsTransientError) {
        supabaseResponse.headers.set("x-hibi-service-status", "degraded");
        logClassifiedError(new Error("Supabase Auth claims temporarily unavailable"), {
          context: "middleware:public_claims_degraded",
          metadata: { pathname: routePath },
        });
      }

      supabaseResponse.headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
      supabaseResponse.headers.set("Pragma", "no-cache");
      supabaseResponse.headers.set("Expires", "0");
      return supabaseResponse;
    }

    let user = null;
    let isTransientAuthOutage = false;

    try {
      const result = await supabase.auth.getUser();
      user = result.data.user;
      const userError = result.error;

      if (userError) {
        const classified = classifyError(userError);

        if (classified.isTransient) {
          isTransientAuthOutage = true;
          logClassifiedError(userError, {
            context: "middleware:getUser",
            metadata: { pathname: request.nextUrl.pathname },
          });
        } else if (
          classified.code !== "SESSION_EXPIRED" &&
          classified.code !== "UNAUTHENTICATED"
        ) {
          logClassifiedError(userError, {
            context: "middleware:getUser",
            metadata: { pathname: request.nextUrl.pathname },
          });
        }

        if (classified.code === "SESSION_EXPIRED") {
          user = null;
        }
      }
    } catch (error) {
      const classified = classifyError(error);

      if (classified.isTransient) {
        isTransientAuthOutage = true;
        logClassifiedError(error, {
          context: "middleware:getUser_exception",
          metadata: { pathname: request.nextUrl.pathname },
        });
      } else if (classified.code === "SESSION_EXPIRED") {
        user = null;
      } else {
        logClassifiedError(error, {
          context: "middleware:getUser_exception",
          metadata: { pathname: request.nextUrl.pathname },
        });
      }
    }

    if (isTransientAuthOutage) {
      supabaseResponse.headers.set("x-hibi-service-status", "degraded");
    }

    supabaseResponse.headers.set(
      "Cache-Control",
      "no-cache, no-store, must-revalidate",
    );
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

    // Preserve active session cookies during temporary network/Supabase outages
    // instead of falsely logging the user out or causing redirect loops.
    if (isTransientAuthOutage && hasSessionCookie) {
      return supabaseResponse;
    }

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
        const requestedPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
        url.searchParams.set("redirectTo", requestedPath);
      } else {
        url.pathname =
          isAdminPath || isPanelPath ? "/panel/login" : "/auth/login";
        const requestedPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
        url.searchParams.set("redirectTo", requestedPath);
      }

      return NextResponse.redirect(url);
    }

    // 2. Admin role validation using trusted database profile
    if (
      (isAdminPath || (isPanelPath && !isPanelLoginPath)) &&
      user &&
      isVerified
    ) {
      try {
        const { data: userData, error } = await supabase
          .from("users")
          .select("role")
          .eq("id", user.id)
          .single();

        if (error) {
          logClassifiedError(error, {
            context: "middleware:admin_role_check",
            metadata: { pathname },
          });

          if (isTransientBackendError(error)) {
            supabaseResponse.headers.set("x-hibi-service-status", "degraded");
            return supabaseResponse;
          }
        }

        if (error || userData?.role !== "admin") {
          await logAuthActivity(user.email || "unknown", "role_mismatch", {
            userAgent: request.headers.get("user-agent") || "unknown",
            page: pathname,
            reason: "unauthorized-admin-access",
            role: userData?.role,
          }).catch(() => {});

          const url = request.nextUrl.clone();
          url.pathname = "/";
          url.searchParams.set("error", "unauthorized");
          return NextResponse.redirect(url);
        }
      } catch (dbError) {
        logClassifiedError(dbError, {
          context: "middleware:admin_role_check_exception",
          metadata: { pathname },
        });

        if (isTransientBackendError(dbError)) {
          supabaseResponse.headers.set("x-hibi-service-status", "degraded");
          return supabaseResponse;
        }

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
      pathname !== "/auth/change-password" && pathname !== "/auth/delete-account" &&
      !isAuthCallbackPath &&
      !isPasswordResetPath &&
      !isForgotPasswordPath
    ) {
      let userRole: string | null = null;

      try {
        const { data: userData, error: roleQueryError } = await supabase
          .from("users")
          .select("role")
          .eq("id", user.id)
          .single();

        if (roleQueryError && isTransientBackendError(roleQueryError)) {
          logClassifiedError(roleQueryError, {
            context: "middleware:user_role_check",
            metadata: { pathname },
          });
          supabaseResponse.headers.set("x-hibi-service-status", "degraded");
          return supabaseResponse;
        }

        userRole = userData?.role ?? null;

        if (!userRole) {
          logClassifiedError(new Error("No role found for user"), {
            context: "middleware:user_role_missing",
            metadata: { pathname },
          });
        }
      } catch (roleError) {
        logClassifiedError(roleError, {
          context: "middleware:user_role_check_exception",
          metadata: { pathname },
        });

        if (isTransientBackendError(roleError)) {
          supabaseResponse.headers.set("x-hibi-service-status", "degraded");
          return supabaseResponse;
        }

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

      const defaultDestination =
        userRole === "admin" ? "/admin/dashboard" : "/account";
      const rawRedirect = request.nextUrl.searchParams.get("redirectTo");
      const safeDestination =
        rawRedirect && !rawRedirect.startsWith("/auth")
          ? getSafeRedirectPath(rawRedirect, defaultDestination)
          : defaultDestination;

      return NextResponse.redirect(new URL(safeDestination, request.url));
    }

    return supabaseResponse;
  } catch (error) {
    logClassifiedError(error, {
      context: "middleware:main",
      metadata: { pathname: request.nextUrl.pathname },
    });

    supabaseResponse.headers.set("x-hibi-service-status", "degraded");
    return supabaseResponse;
  }
}