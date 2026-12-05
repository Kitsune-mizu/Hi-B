"use client";

import { useState, useTransition, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuth } from "@/contexts/auth-context";
import {
  addToCartAction,
  updateCartQuantityAction,
  removeFromCartAction,
} from "@/app/actions/cart";
import type { ActionResponse } from "@/lib/server-action-response";

const MAX_RETRIES = 2;
const RETRY_DELAY = 500;

async function retryAction<T>(
  action: () => Promise<ActionResponse<T>>,
  attempt = 1,
): Promise<ActionResponse<T>> {
  try {
    return await action();
  } catch (error) {
    if (attempt < MAX_RETRIES) {
      await new Promise((resolve) =>
        setTimeout(resolve, RETRY_DELAY * Math.pow(2, attempt - 1)),
      );
      return retryAction(action, attempt + 1);
    }
    throw error;
  }
}

export function useCartActions() {
  const router = useRouter();
  const { isAuthenticated, loading, isVerified } = useAuth();
  const [isPending, startTransition] = useTransition();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [showFloatingItem, setShowFloatingItem] = useState(false);
  const inFlightAddIdsRef = useRef(new Set<string>());

  const handleError = useCallback(
    (error: string, code?: string) => {
      if (error === "Not authenticated" || code === "UNAUTHENTICATED") {
        toast.error("Please sign in to manage your cart");
        router.push("/auth/login");
      } else if (error.includes("Session")) {
        toast.error("Session expired, please sign in again");
        router.push("/auth/login");
      } else {
        toast.error(error);
      }
    },
    [router],
  );

  const addToCart = useCallback(
    (productId: string, quantity: number = 1) => {
      if (loading || inFlightAddIdsRef.current.has(productId)) return;

      if (!isAuthenticated || !isVerified) {
        toast.error(
          !isAuthenticated
            ? "Please sign in to add items to cart"
            : "Please verify your email to add items to cart",
        );
        router.push("/auth/login");
        return;
      }

      inFlightAddIdsRef.current.add(productId);
      setLoadingId(productId);
      startTransition(async () => {
        try {
          // Adding increments quantity; retrying after a lost response could add twice.
          const result = (await addToCartAction(
            productId,
            quantity,
          )) as ActionResponse;

          if (!result.success) {
            handleError(result.error, result.code);
          } else {
            setShowFloatingItem(true);
            setTimeout(() => setShowFloatingItem(false), 1200);
            toast.success("Item added to cart");
            router.refresh();
          }
        } catch {
          handleError("Failed to add item to cart");
        } finally {
          inFlightAddIdsRef.current.delete(productId);
          setLoadingId(null);
        }
      });
    },
    [loading, isAuthenticated, isVerified, router, handleError],
  );

  const updateQuantity = useCallback(
    (cartItemId: string, quantity: number) => {
      if (!isAuthenticated) {
        toast.error("Please sign in to update cart");
        router.push("/auth/login");
        return;
      }

      setLoadingId(cartItemId);
      startTransition(async () => {
        try {
          const result = (await retryAction(() =>
            updateCartQuantityAction(cartItemId, quantity) as Promise<ActionResponse>,
          )) as ActionResponse;

          if (!result.success) {
            handleError(result.error, result.code);
          } else {
            router.refresh();
          }
        } catch {
          handleError("Failed to update cart");
        } finally {
          setLoadingId(null);
        }
      });
    },
    [isAuthenticated, router, handleError],
  );

  const removeFromCart = useCallback(
    (cartItemId: string) => {
      if (!isAuthenticated) {
        toast.error("Please sign in to remove items from cart");
        router.push("/auth/login");
        return;
      }

      setLoadingId(cartItemId);
      startTransition(async () => {
        try {
          const result = (await retryAction(() =>
            removeFromCartAction(cartItemId) as Promise<ActionResponse>,
          )) as ActionResponse;

          if (!result.success) {
            handleError(result.error, result.code);
          } else {
            toast.success("Item removed from cart");
            router.refresh();
          }
        } catch {
          handleError("Failed to remove item");
        } finally {
          setLoadingId(null);
        }
      });
    },
    [isAuthenticated, router, handleError],
  );

  return {
    addToCart,
    updateQuantity,
    removeFromCart,
    isLoading: isPending,
    loadingId,
    showFloatingItem,
    isAuthenticated,
  };
}
