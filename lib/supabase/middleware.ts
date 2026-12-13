import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { logAuthActivity } from "@/app/actions/auth-validation";
import { getServerSupabaseConfig } from "@/lib/env/server";
import { getTrustedUserRole } from "@/lib/supabase/user-role";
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

function isStaleRefreshTokenError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const errObj = error as { code?: unknown; message?: unknown };
  const code = typeof errObj.code === "string" ? errObj.code.toLowerCase() : "";
  const msg = typeof errObj.message === "string" ? errObj.message.toLowerCase() : "";
  return (
    code === "refresh_token_not_found" ||
    code === "session_not_found" ||
    msg.includes("refresh token not found") ||
    msg.includes("invalid refresh token")
  );
}

function clearStaleSupabaseCookies(
  request: NextRequest,
  response: NextResponse,
): void {
  for (const cookie of request.cookies.getAll()) {
    if (cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token")) {
      request.cookies.delete(cookie.name);
      response.cookies.delete(cookie.name);
    }
  }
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
    const isAdminApiPath = routePath.startsWith("/api/admin/");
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

      if (isAdminApiPath) {
        return NextResponse.json(
          { success: false, error: "Unauthorized" },
          { status: 401, headers: { "Cache-Control": "no-store" } },
        );
      }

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

    if (routePath.startsWith("/api/") && !isAdminApiPath) {
      supabaseResponse.headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
      return supabaseResponse;
    }

    if (isAdminApiPath) {
      supabaseResponse.headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
    }

    const requiresUserRecord =
      routePath.startsWith("/admin") ||
      isAdminApiPath ||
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
          if (isStaleRefreshTokenError(claimsError)) {
            clearStaleSupabaseCookies(request, supabaseResponse);
          } else {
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
        }
      } catch (claimsException) {
        if (isStaleRefreshTokenError(claimsException)) {
          clearStaleSupabaseCookies(request, supabaseResponse);
        } else {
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
      let result = await supabase.auth.getUser();
      if (result.error && classifyError(result.error).isTransient) {
        await new Promise((resolve) => setTimeout(resolve, 150));
        result = await supabase.auth.getUser();
      }
      user = result.data.user;
      const userError = result.error;

      if (userError) {
        if (isStaleRefreshTokenError(userError)) {
          clearStaleSupabaseCookies(request, supabaseResponse);
          user = null;
        } else {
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
            clearStaleSupabaseCookies(request, supabaseResponse);
            user = null;
          }
        }
      }
    } catch (error) {
      if (isStaleRefreshTokenError(error)) {
        clearStaleSupabaseCookies(request, supabaseResponse);
        user = null;
      } else {
        const classified = classifyError(error);

        if (classified.isTransient) {
          isTransientAuthOutage = true;
          logClassifiedError(error, {
            context: "middleware:getUser_exception",
            metadata: { pathname: request.nextUrl.pathname },
          });
        } else if (classified.code === "SESSION_EXPIRED") {
          clearStaleSupabaseCookies(request, supabaseResponse);
          user = null;
        } else {
          logClassifiedError(error, {
            context: "middleware:getUser_exception",
            metadata: { pathname: request.nextUrl.pathname },
          });
        }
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

    const isAdminPath = pathname.startsWith("/admin") || isAdminApiPath;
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

    // API callers receive JSON instead of following a browser login redirect.
    if (isAdminApiPath && (!user || !isVerified)) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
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
        const userRole = await getTrustedUserRole(supabase, user.id);

        if (userRole !== "admin") {
          await logAuthActivity(user.email || "unknown", "role_mismatch", {
            userAgent: request.headers.get("user-agent") || "unknown",
            page: pathname,
            reason: "unauthorized-admin-access",
            role: userRole,
          }).catch(() => {});

          if (isAdminApiPath) {
            return NextResponse.json(
              { success: false, error: "Forbidden" },
              { status: 403, headers: { "Cache-Control": "no-store" } },
            );
          }

          const url = request.nextUrl.clone();
          url.pathname = "/";
          url.searchParams.set("error", "unauthorized");
          return NextResponse.redirect(url);
        }

        const { data: activeAdminSession, error: activeSessionError } =
          await supabase.rpc("is_current_admin_auth_session_active");

        if (activeSessionError) throw activeSessionError;

        if (activeAdminSession !== true) {
          if (isAdminApiPath) {
            const revokedResponse = NextResponse.json(
              {
                success: false,
                error: "This admin session has been revoked.",
                code: "SESSION_REVOKED",
              },
              { status: 401, headers: { "Cache-Control": "no-store" } },
            );
            clearStaleSupabaseCookies(request, revokedResponse);
            return revokedResponse;
          }

          const url = request.nextUrl.clone();
          url.pathname = "/panel/login";
          url.searchParams.set("error", "session_revoked");
          const revokedResponse = NextResponse.redirect(url);
          clearStaleSupabaseCookies(request, revokedResponse);
          return revokedResponse;
        }
      } catch (dbError) {
        logClassifiedError(dbError, {
          context: "middleware:admin_role_check_exception",
          metadata: { pathname },
        });

        if (isTransientBackendError(dbError)) {
          supabaseResponse.headers.set("x-hibi-service-status", "degraded");
          if (isAdminApiPath) {
            return NextResponse.json(
              { success: false, error: "Admin session validation is temporarily unavailable." },
              { status: 503, headers: { "Cache-Control": "no-store" } },
            );
          }
          return supabaseResponse;
        }

        if (isAdminApiPath) {
          return NextResponse.json(
            { success: false, error: "Unable to validate admin access." },
            { status: 503, headers: { "Cache-Control": "no-store" } },
          );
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
        userRole = await getTrustedUserRole(supabase, user.id);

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