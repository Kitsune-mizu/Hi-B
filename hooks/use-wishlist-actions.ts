/**
 * useWishlistActions Hook
 * Manages wishlist operations with loading states, retry logic, and user feedback
 */

"use client";

import { useState, useEffect, useTransition, useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuth } from "@/contexts/auth-context";
import {
  toggleWishlistAction,
  getWishlistIdsAction,
} from "@/app/actions/wishlist";

const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // ms

/**
 * Hook for managing wishlist operations
 * Handles fetching wishlist items and toggling wishlist state with retry logic
 */
export function useWishlistActions() {
  const router = useRouter();
  const { isAuthenticated, loading, isVerified } = useAuth();
  const [isPending, startTransition] = useTransition();
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  /**
   * Fetch user's current wishlist on mount with retry logic
   */
  const fetchWishlistIds = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        console.log("[v0] Fetching wishlist - attempt", attempt);

        const result = (await getWishlistIdsAction()) as {
          data?: string[];
          error?: string;
        };

        if (result.data) {
          setWishlistIds(result.data);
          setRetryCount(0);

          console.log(
            "[v0] Wishlist fetched successfully:",
            result.data.length,
            "items",
          );

          setIsInitialized(true);
          return;
        }

        if (!result.error || attempt >= MAX_RETRIES) {
          console.error(
            "[v0] Final wishlist fetch failed:",
            result.error,
          );
          toast.error("Failed to load wishlist");
          setIsInitialized(true);
          return;
        }

        console.warn(
          `[v0] Wishlist fetch failed (${attempt}/${MAX_RETRIES}):`,
          result.error,
        );
      } catch (error) {
        console.error("[v0] Wishlist fetch error:", error);

        if (attempt >= MAX_RETRIES) {
          setIsInitialized(true);
          toast.error("Failed to load wishlist after retries");
          return;
        }
      }

      // Exponential backoff before the next attempt.
      await new Promise((resolve) =>
        setTimeout(resolve, RETRY_DELAY * Math.pow(2, attempt - 1)),
      );

      setRetryCount(attempt);
    }

    setIsInitialized(true);
  }, [isAuthenticated]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void fetchWishlistIds();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [fetchWishlistIds]);

  /**
   * Toggle product in wishlist (add/remove) with retry logic
   */
  const toggleWishlist = useCallback(
    (productId: string) => {
      // Don't act while loading
      if (loading) return;

      // Check authentication and verification before attempting
      if (!isAuthenticated || !isVerified) {
        toast.error(!isAuthenticated ? "Please sign in to use wishlist" : "Please verify your email to use wishlist");
        router.push("/auth/login");
        return;
      }

      if (!isAuthenticated) {
        toast.error("Session expired, please sign in again");
        router.push("/auth/login");
        return;
      }

      setLoadingId(productId);
      startTransition(async () => {
        try {
          console.log("[v0] Toggling wishlist for product:", productId);
          const result = (await toggleWishlistAction(productId)) as {
            success?: boolean;
            error?: string;
            data?: { added: boolean };
          };

          if (result.error) {
            console.error("[v0] Wishlist toggle error:", result.error);
            if (
              result.error === "Not authenticated" ||
              result.error.includes("UNAUTHENTICATED")
            ) {
              toast.error("Please sign in to use wishlist");
              router.push("/auth/login");
            } else {
              toast.error(result.error || "Failed to update wishlist");
            }
          } else if (result.success && result.data) {
            // Optimistic update
            if (result.data.added) {
              setWishlistIds((prev) => [...prev, productId]);
              toast.success("Added to wishlist");
            } else {
              setWishlistIds((prev) => prev.filter((id) => id !== productId));
              toast.success("Removed from wishlist");
            }
            console.log("[v0] Wishlist updated successfully");
            router.refresh();
          }
        } catch (error) {
          console.error("[v0] Wishlist toggle exception:", error);
          toast.error("Failed to update wishlist");
        } finally {
          setLoadingId(null);
        }
      });
    },
    [isAuthenticated, isVerified, loading, router]
  );

  return {
    toggleWishlist,
    wishlistIds,
    isLoading: isPending,
    loadingId,
    isInitialized: (!isAuthenticated || isInitialized) && !isPending,
    retryCount,
    isInWishlist: useCallback(
      (productId: string) => wishlistIds.includes(productId),
      [wishlistIds]
    ),
  };
}
