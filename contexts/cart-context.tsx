
/**
 * Cart Context
 * Manages global shopping cart state and provides cart management hooks
 */

"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
} from "react";
import type { CartItem, Product } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { supabaseOperation, formatErrorMessage } from "@/lib/supabase/utils";
import { useAuth } from "./auth-context";

export interface CartContextType {
  items: (CartItem & { product?: Product })[];
  isLoading: boolean;
  error: string | null;
  addItem: (item: CartItem & { product?: Product }) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  getItemCount: () => number;
  getTotalPrice: () => number;
  refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

interface CartProviderProps {
  children: React.ReactNode;
  initialItems?: (CartItem & { product?: Product })[];
}

type SupabaseClientInstance = NonNullable<ReturnType<typeof createClient>>;
type AuthUser = ReturnType<typeof useAuth>["user"];

interface CartProviderContentProps {
  children: React.ReactNode;
  initialItems: (CartItem & { product?: Product })[];
  supabase: SupabaseClientInstance;
  user: AuthUser;
  isAuthenticated: boolean;
}

/**
 * Outer provider: handles Supabase configuration.
 * The inner component is mounted only when Supabase is available.
 */
export function CartProvider({
  children,
  initialItems = [],
}: CartProviderProps) {
  const { user, isAuthenticated } = useAuth();
  const supabase = createClient();

  if (!supabase) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <p className="text-red-500">
            Configuration error: Please check your environment variables.
          </p>
          <p className="mt-2 text-sm text-gray-600">
            See console for details.
          </p>
        </div>
      </div>
    );
  }

  return (
    <CartProviderContent
      key={isAuthenticated && user ? user.id : "anonymous"}
      supabase={supabase}
      user={user}
      isAuthenticated={isAuthenticated}
      initialItems={isAuthenticated ? initialItems : []}
    >
      {children}
    </CartProviderContent>
  );
}

/**
 * Inner provider: manages cart state and database synchronization.
 * Remounting when the authenticated user changes resets the previous cart.
 */
function CartProviderContent({
  children,
  initialItems,
  supabase,
  user,
  isAuthenticated,
}: CartProviderContentProps) {
  const [items, setItems] = useState<(CartItem & { product?: Product })[]>(
    initialItems
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const userId = user?.id;

  /**
   * Refresh cart from database.
   */
  const refreshCart = useCallback(async () => {
    if (!isAuthenticated || !userId) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await supabaseOperation(async () => {
        const { data, error } = await supabase
          .from("cart")
          .select(`
            *,
            product:products(*)
          `)
          .eq("user_id", userId);

        return { data, error };
      }, "Failed to load cart");

      if (result.success && result.data) {
        setItems(result.data);
      } else if (result.error) {
        setError(formatErrorMessage(result.error));
      }
    } catch {
      setError("Failed to load cart");
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, userId, supabase]);

  /**
   * Add item to cart or update quantity if it already exists.
   */
  const addItem = useCallback(
    async (item: CartItem & { product?: Product }) => {
      if (!isAuthenticated || !userId) {
        setError("Please login to add items to cart");
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const result = await supabaseOperation(async () => {
          const { data: existingItem, error: fetchError } = await supabase
            .from("cart")
            .select("*")
            .eq("user_id", userId)
            .eq("product_id", item.product_id)
            .single();

          if (fetchError && fetchError.code !== "PGRST116") {
            return { data: null, error: fetchError };
          }

          if (existingItem) {
            const { data, error } = await supabase
              .from("cart")
              .update({
                quantity: existingItem.quantity + item.quantity,
              })
              .eq("id", existingItem.id)
              .select(`
                *,
                product:products(*)
              `)
              .single();

            return { data, error };
          }

          const { data, error } = await supabase
            .from("cart")
            .insert({
              user_id: userId,
              product_id: item.product_id,
              quantity: item.quantity,
            })
            .select(`
              *,
              product:products(*)
            `)
            .single();

          return { data, error };
        }, "Failed to add item to cart");

        if (result.success) {
          await refreshCart();
        } else if (result.error) {
          setError(formatErrorMessage(result.error));
        }
      } catch {
        setError("Failed to add item to cart");
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, userId, supabase, refreshCart]
  );

  /**
   * Remove item from cart.
   */
  const removeItem = useCallback(
    async (itemId: string) => {
      if (!isAuthenticated || !userId) {
        setError("Please login to modify cart");
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const result = await supabaseOperation(async () => {
          const { data, error } = await supabase
            .from("cart")
            .delete()
            .eq("id", itemId)
            .eq("user_id", userId)
            .select();

          return { data, error };
        }, "Failed to remove item from cart");

        if (result.success) {
          await refreshCart();
        } else if (result.error) {
          setError(formatErrorMessage(result.error));
        }
      } catch {
        setError("Failed to remove item from cart");
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, userId, supabase, refreshCart]
  );

  /**
   * Update item quantity.
   */
  const updateQuantity = useCallback(
    async (itemId: string, quantity: number) => {
      if (!isAuthenticated || !userId) {
        setError("Please login to modify cart");
        return;
      }

      if (quantity <= 0) {
        await removeItem(itemId);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const result = await supabaseOperation(async () => {
          const { data, error } = await supabase
            .from("cart")
            .update({ quantity })
            .eq("id", itemId)
            .eq("user_id", userId)
            .select(`
              *,
              product:products(*)
            `)
            .single();

          return { data, error };
        }, "Failed to update item quantity");

        if (result.success) {
          await refreshCart();
        } else if (result.error) {
          setError(formatErrorMessage(result.error));
        }
      } catch {
        setError("Failed to update item quantity");
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, userId, supabase, refreshCart, removeItem]
  );

  /**
   * Clear all items from cart.
   */
  const clearCart = useCallback(async () => {
    if (!isAuthenticated || !userId) {
      setError("Please login to clear cart");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await supabaseOperation(async () => {
        const { data, error } = await supabase
          .from("cart")
          .delete()
          .eq("user_id", userId)
          .select();

        return { data, error };
      }, "Failed to clear cart");

      if (result.success) {
        await refreshCart();
      } else if (result.error) {
        setError(formatErrorMessage(result.error));
      }
    } catch {
      setError("Failed to clear cart");
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, userId, supabase, refreshCart]);

  const getItemCount = useCallback(() => {
    return items.reduce((sum, item) => sum + item.quantity, 0);
  }, [items]);

  const getTotalPrice = useCallback(() => {
    return items.reduce((sum, item) => {
      const price = item.product?.price || 0;
      return sum + price * item.quantity;
    }, 0);
  }, [items]);

  // Refresh cart after authentication becomes available.
  useEffect(() => {
    if (!isAuthenticated || !userId) return;

    let cancelled = false;

    const loadInitialCart = async () => {
      try {
        const result = await supabaseOperation(async () => {
          const { data, error } = await supabase
            .from("cart")
            .select(`
              *,
              product:products(*)
            `)
            .eq("user_id", userId);

          return { data, error };
        }, "Failed to load cart");

        if (cancelled) return;

        if (result.success && result.data) {
          setItems(result.data);
        } else if (result.error) {
          setError(formatErrorMessage(result.error));
        }
      } catch {
        if (!cancelled) {
          setError("Failed to load cart");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadInitialCart();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, userId, supabase]);

  const value: CartContextType = {
    items,
    isLoading,
    error,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    getItemCount,
    getTotalPrice,
    refreshCart,
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextType {
  const context = useContext(CartContext);

  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }

  return context;
}

export function useCartItemCount(): number {
  const { getItemCount } = useCart();
  return getItemCount();
}
