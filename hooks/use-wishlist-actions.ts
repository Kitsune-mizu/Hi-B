/**
 * useWishlistActions Hook
 * Manages wishlist operations with loading states, retry logic, and real-time badge sync
 */

"use client";

import { useState, useEffect, useTransition, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuth } from "@/contexts/auth-context";
import {
  toggleWishlistAction,
  getWishlistIdsAction,
} from "@/app/actions/wishlist";

const MAX_RETRIES = 3;
const RETRY_DELAY = 1000;
const WISHLIST_SYNC_EVENT = "hibi:wishlist-updated";

function broadcastWishlistIds(ids: string[]) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<{ wishlistIds: string[] }>(WISHLIST_SYNC_EVENT, {
      detail: { wishlistIds: ids },
    })
  );
}

export function useWishlistActions() {
  const router = useRouter();
  const { isAuthenticated, loading, isVerified } = useAuth();
  const [isPending, startTransition] = useTransition();
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const wishlistIdsRef = useRef<string[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    wishlistIdsRef.current = wishlistIds;
  }, [wishlistIds]);

  const fetchWishlistIds = useCallback(async () => {
    if (!isAuthenticated) {
      setWishlistIds([]);
      setIsInitialized(false);
      return;
    }

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const result = (await getWishlistIdsAction()) as {
          data?: string[];
          error?: string;
        };

        if (result.data) {
          setWishlistIds(result.data);
          wishlistIdsRef.current = result.data;
          broadcastWishlistIds(result.data);
          setRetryCount(0);
          setIsInitialized(true);
          return;
        }

        if (!result.error || attempt >= MAX_RETRIES) {
          toast.error("Failed to load wishlist");
          setIsInitialized(true);
          return;
        }
      } catch {
        if (attempt >= MAX_RETRIES) {
          setIsInitialized(true);
          toast.error("Failed to load wishlist after retries");
          return;
        }
      }

      await new Promise((resolve) =>
        setTimeout(resolve, RETRY_DELAY * Math.pow(2, attempt - 1))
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

  useEffect(() => {
    const handleSync = (event: Event) => {
      const customEvent = event as CustomEvent<{ wishlistIds?: string[] }>;
      if (Array.isArray(customEvent.detail?.wishlistIds)) {
        setWishlistIds(customEvent.detail.wishlistIds);
        wishlistIdsRef.current = customEvent.detail.wishlistIds;
        setIsInitialized(true);
      }
    };

    window.addEventListener(WISHLIST_SYNC_EVENT, handleSync);
    return () => {
      window.removeEventListener(WISHLIST_SYNC_EVENT, handleSync);
    };
  }, []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      if (loading) return;

      if (!isAuthenticated || !isVerified) {
        toast.error(
          !isAuthenticated
            ? "Please sign in to use wishlist"
            : "Please verify your email to use wishlist"
        );
        router.push("/auth/login");
        return;
      }

      setLoadingId(productId);
      startTransition(async () => {
        try {
          const result = (await toggleWishlistAction(productId)) as {
            success?: boolean;
            error?: string;
            data?: { added: boolean };
          };

          if (result.error) {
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
            const currentIds = wishlistIdsRef.current;
            const nextIds = result.data.added
              ? Array.from(new Set([...currentIds, productId]))
              : currentIds.filter((id) => id !== productId);

            setWishlistIds(nextIds);
            wishlistIdsRef.current = nextIds;
            broadcastWishlistIds(nextIds);

            toast.success(
              result.data.added ? "Added to wishlist" : "Removed from wishlist"
            );
            router.refresh();
          }
        } catch {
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
