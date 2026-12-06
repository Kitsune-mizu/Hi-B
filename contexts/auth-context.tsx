/**
 * Authentication Context
 * Resilient authentication state management across transient network/backend outages
 */

"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@/lib/types";
import { USER_ROLES } from "@/lib/constants";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import {
  classifyError,
  isTransientBackendError,
} from "@/lib/errors/error-classifier";
import { logClassifiedError } from "@/lib/errors/error-logger";

/**
 * Auth context value type
 */
export interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  isVerified: boolean;
  error: string | null;
  serviceUnavailable: boolean;
  retryAuth: () => Promise<void>;
}

function mapSupabaseUser(authUser: SupabaseUser): User {
  return {
    id: authUser.id,
    email: authUser.email ?? null,
    name:
      authUser.user_metadata?.display_name ??
      authUser.user_metadata?.name ??
      null,
    // Keep client role display conservative; authorization uses the database profile.
    role: USER_ROLES.CUSTOMER,
    phone: authUser.user_metadata?.phone ?? null,
    address: authUser.user_metadata?.address ?? null,
    created_at: authUser.created_at ?? new Date().toISOString(),
    updated_at: authUser.updated_at ?? new Date().toISOString(),
    country: authUser.user_metadata?.country ?? null,
    province: authUser.user_metadata?.province ?? null,
    city: authUser.user_metadata?.city ?? null,
    district: authUser.user_metadata?.district ?? null,
    subdistrict: authUser.user_metadata?.subdistrict ?? null,
    street: authUser.user_metadata?.street ?? null,
  };
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isVerified, setIsVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serviceUnavailable, setServiceUnavailable] = useState(false);

  const isMountedRef = useRef(true);
  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null);

  const getSupabase = useCallback(() => {
    if (!supabaseRef.current && typeof window !== "undefined") {
      supabaseRef.current = createClient();
    }
    return supabaseRef.current;
  }, []);

  const initializeAuth = useCallback(async () => {
    if (typeof window === "undefined") return;

    const supabase = getSupabase();
    if (!supabase) return;

    try {
      setLoading(true);

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (!isMountedRef.current) return;

      if (sessionError) {
        const classified = classifyError(sessionError);

        if (classified.isTransient) {
          logClassifiedError(sessionError, {
            context: "auth-context:getSession",
          });
          setServiceUnavailable(true);
          setError(classified.userMessage);
          // Keep existing user state intact during temporary outages
          return;
        }

        if (classified.code === "SESSION_EXPIRED") {
          await supabase.auth.signOut().catch(() => {});
          setUser(null);
          setIsVerified(false);
          setServiceUnavailable(false);
          setError(null);
          return;
        }

        if (classified.code === "UNAUTHENTICATED") {
          setUser(null);
          setIsVerified(false);
          setServiceUnavailable(false);
          setError(null);
          return;
        }

        logClassifiedError(sessionError, {
          context: "auth-context:getSession_error",
        });
        setError(classified.userMessage);
        setServiceUnavailable(false);
        setUser(null);
        setIsVerified(false);
        return;
      }

      setServiceUnavailable(false);
      setError(null);

      if (session?.user) {
        setUser(mapSupabaseUser(session.user));
        setIsVerified(!!session.user.email_confirmed_at);
      } else {
        setUser(null);
        setIsVerified(false);
      }
    } catch (err) {
      if (!isMountedRef.current) return;

      const classified = classifyError(err);

      if (classified.isTransient || isTransientBackendError(err)) {
        logClassifiedError(err, {
          context: "auth-context:init_transient",
        });
        setServiceUnavailable(true);
        setError(classified.userMessage);
        // Do not wipe current user state on transient network failure
        return;
      }

      if (classified.code === "SESSION_EXPIRED") {
        await supabase.auth.signOut().catch(() => {});
        setUser(null);
        setIsVerified(false);
        setServiceUnavailable(false);
        setError(null);
        return;
      }

      logClassifiedError(err, {
        context: "auth-context:init_unexpected",
      });
      setError(classified.userMessage);
      setServiceUnavailable(false);
      setUser(null);
      setIsVerified(false);
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [getSupabase]);

  useEffect(() => {
    isMountedRef.current = true;
    const supabase = getSupabase();
    if (!supabase) return;

    void initializeAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMountedRef.current) return;

      if (event === "TOKEN_REFRESHED" && !session) {
        setUser(null);
        setIsVerified(false);
        setError(null);
        setServiceUnavailable(false);
        setLoading(false);
        return;
      }

      if (session?.user) {
        setUser(mapSupabaseUser(session.user));
        setIsVerified(!!session.user.email_confirmed_at);
        setError(null);
        setServiceUnavailable(false);
      } else if (event === "SIGNED_OUT") {
        setUser(null);
        setIsVerified(false);
        setError(null);
        setServiceUnavailable(false);
      }

      setLoading(false);
    });

    const handleForceRefresh = async () => {
      if (!isMountedRef.current) return;
      try {
        const {
          data: { session },
          error: refreshError,
        } = await supabase.auth.getSession();

        if (!isMountedRef.current) return;

        if (refreshError) {
          const classified = classifyError(refreshError);
          if (classified.isTransient) {
            setServiceUnavailable(true);
            setError(classified.userMessage);
          }
          setLoading(false);
          return;
        }

        if (session?.user) {
          setUser(mapSupabaseUser(session.user));
          setIsVerified(!!session.user.email_confirmed_at);
          setError(null);
          setServiceUnavailable(false);
        }
      } catch (err) {
        if (isMountedRef.current && isTransientBackendError(err)) {
          setServiceUnavailable(true);
          setError(classifyError(err).userMessage);
        }
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
        }
      }
    };

    const handleSessionSync = (event: Event) => {
      const name = (event as CustomEvent<{ name?: string | null }>).detail
        ?.name;

      if (name === undefined) return;

      setUser((currentUser) => {
        if (!currentUser) return currentUser;
        return {
          ...currentUser,
          name,
        };
      });
    };

    const handleBrowserOnline = () => {
      if (isMountedRef.current) {
        void initializeAuth();
      }
    };

    window.addEventListener("auth:force-refresh", handleForceRefresh);
    window.addEventListener("auth:sync-session", handleSessionSync);
    window.addEventListener("online", handleBrowserOnline);

    return () => {
      isMountedRef.current = false;
      subscription.unsubscribe();
      window.removeEventListener("auth:force-refresh", handleForceRefresh);
      window.removeEventListener("auth:sync-session", handleSessionSync);
      window.removeEventListener("online", handleBrowserOnline);
    };
  }, [getSupabase, initializeAuth]);

  const value: AuthContextType = {
    user,
    loading,
    isAuthenticated: !!user,
    isVerified,
    error,
    serviceUnavailable,
    retryAuth: initializeAuth,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Hook to access authentication context
 * @throws Error if used outside of AuthProvider
 */
export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}