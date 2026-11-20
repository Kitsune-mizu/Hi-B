/**
 * Authentication Context
 * Simplified authentication state management
 */

"use client";

import React, { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@/lib/types";
import { USER_ROLES } from "@/lib/constants";

/**
 * Auth context value type
 */
export interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  isVerified: boolean;
  error: string | null;
}

/**
 * Create auth context
 */
const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Auth provider component props
 */
interface AuthProviderProps {
  children: React.ReactNode;
}

/**
 * Auth provider component
 * Simplified authentication state management
 */
export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isVerified, setIsVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Only run on client
    if (typeof window === "undefined") return;

    const supabase = createClient();
    if (!supabase) return;
    
    let isMounted = true;

    const initializeAuth = async () => {
      try {
        setLoading(true);
        setError(null);

        // Get initial session
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (sessionError) {
          // Filter out expected errors for guest users
          if (sessionError.message !== "Auth session missing!" && 
              sessionError.message !== "Invalid Refresh Token: Refresh Token Not Found") {
            console.error("[Auth] Session error:", sessionError);
            setError(sessionError.message);
          }
          // For refresh token errors, clear the session and continue as guest
          if (sessionError.message === "Invalid Refresh Token: Refresh Token Not Found") {
            await supabase.auth.signOut();
          }
          setUser(null);
          setIsVerified(false);
          return;
        }

        if (session?.user) {
          const userData: User = {
            id: session.user.id,
            email: session.user.email ?? null,
            name: session.user.user_metadata?.name ?? null,
            role: session.user.user_metadata?.role ?? USER_ROLES.CUSTOMER,
            phone: session.user.user_metadata?.phone ?? null,
            address: session.user.user_metadata?.address ?? null,
            created_at: session.user.created_at ?? new Date().toISOString(),
            updated_at: session.user.updated_at ?? new Date().toISOString(),
            country: session.user.user_metadata?.country ?? null,
            province: session.user.user_metadata?.province ?? null,
            city: session.user.user_metadata?.city ?? null,
            district: session.user.user_metadata?.district ?? null,
            subdistrict: session.user.user_metadata?.subdistrict ?? null,
            street: session.user.user_metadata?.street ?? null,
          };

          setUser(userData);
          setIsVerified(!!session.user.email_confirmed_at);
        } else {
          setUser(null);
          setIsVerified(false);
        }
      } catch (err) {
        console.error("[Auth] Initialization error:", err);
        // Don't set error for refresh token issues - just clear session
        if (err instanceof Error && err.message.includes("Refresh Token")) {
          await supabase.auth.signOut().catch(() => {});
        } else {
          setError("Failed to initialize authentication");
        }
        setUser(null);
        setIsVerified(false);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    initializeAuth();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!isMounted) return;

        console.log("[Auth] State changed:", event);

        // Handle token refresh errors gracefully
        if (event === 'TOKEN_REFRESHED' && !session) {
          console.log("[Auth] Token refresh failed, clearing session");
          setUser(null);
          setIsVerified(false);
          setError(null);
          setLoading(false);
          return;
        }

        if (session?.user) {
          const userData: User = {
            id: session.user.id,
            email: session.user.email ?? null,
            name: session.user.user_metadata?.name ?? null,
            role: session.user.user_metadata?.role ?? USER_ROLES.CUSTOMER,
            phone: session.user.user_metadata?.phone ?? null,
            address: session.user.user_metadata?.address ?? null,
            created_at: session.user.created_at ?? new Date().toISOString(),
            updated_at: session.user.updated_at ?? new Date().toISOString(),
            country: session.user.user_metadata?.country ?? null,
            province: session.user.user_metadata?.province ?? null,
            city: session.user.user_metadata?.city ?? null,
            district: session.user.user_metadata?.district ?? null,
            subdistrict: session.user.user_metadata?.subdistrict ?? null,
            street: session.user.user_metadata?.street ?? null,
          };

          setUser(userData);
          setIsVerified(!!session.user.email_confirmed_at);
          setError(null);
        } else {
          setUser(null);
          setIsVerified(false);
          setError(null);
        }

        setLoading(false);
      }
    );

    // Listen for force refresh event (triggered after login)
    const handleForceRefresh = async () => {
      if (!isMounted) return;
      console.log("[Auth] Force refresh triggered");
      
      // Force refresh the session from Supabase
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session?.user) {
        const userData: User = {
          id: session.user.id,
          email: session.user.email ?? null,
          name: session.user.user_metadata?.name ?? null,
          role: session.user.user_metadata?.role ?? USER_ROLES.CUSTOMER,
          phone: session.user.user_metadata?.phone ?? null,
          address: session.user.user_metadata?.address ?? null,
          created_at: session.user.created_at ?? new Date().toISOString(),
          updated_at: session.user.updated_at ?? new Date().toISOString(),
          country: session.user.user_metadata?.country ?? null,
          province: session.user.user_metadata?.province ?? null,
          city: session.user.user_metadata?.city ?? null,
          district: session.user.user_metadata?.district ?? null,
          subdistrict: session.user.user_metadata?.subdistrict ?? null,
          street: session.user.user_metadata?.street ?? null,
        };

        setUser(userData);
        setIsVerified(!!session.user.email_confirmed_at);
        setError(null);
      }
      
      setLoading(false);
    };

    // Listen for profile updates from useSessionSync.
    const handleSessionSync = (event: Event) => {
      const name = (
        event as CustomEvent<{ name?: string | null }>
      ).detail?.name;

      if (name === undefined) return;

      setUser((currentUser) => {
        if (!currentUser) return currentUser;

        return {
          ...currentUser,
          name,
        };
      });
    };

    window.addEventListener('auth:force-refresh', handleForceRefresh);
    window.addEventListener("auth:sync-session", handleSessionSync);

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      window.removeEventListener('auth:force-refresh', handleForceRefresh);
      window.removeEventListener("auth:sync-session", handleSessionSync);
    };
  }, []);

  const value: AuthContextType = {
    user,
    loading,
    isAuthenticated: !!user,
    isVerified,
    error,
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

/**
 * Convenience hook to get the current authenticated user
 * Returns null if not authenticated or still loading
 */
export function useAuthUser(): User | null {
  const { user, loading } = useAuth();
  return loading ? null : user;
}
