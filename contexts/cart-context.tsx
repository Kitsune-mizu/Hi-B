/**
 * Cart Context
 * Manages global shopping cart state and provides cart management hooks
 */

"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import type { CartItem, Product } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { supabaseOperation, formatErrorMessage } from "@/lib/supabase/utils";
import { useAuth } from "./auth-context";

/**
 * Cart context value type
 */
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

/**
 * Create cart context
 */
const CartContext = createContext<CartContextType | undefined>(undefined);

/**
 * Cart provider component props
 */
interface CartProviderProps {
  children: React.ReactNode;
  initialItems?: (CartItem & { product?: Product })[];
}

/**
 * Cart provider component
 * Manages shopping cart state for the application with database sync
 */
export function CartProvider({ children, initialItems = [] }: CartProviderProps) {
  const [items, setItems] = useState<(CartItem & { product?: Product })[]>(initialItems);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user, isAuthenticated } = useAuth();
  const supabase = createClient();
  
  if (!supabase) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-red-500">Configuration error: Please check your environment variables.</p>
          <p className="text-sm text-gray-600 mt-2">See console for details.</p>
        </div>
      </div>
    );
  }

  // Load cart from database when user authenticates
  useEffect(() => {
    if (isAuthenticated && user) {
      refreshCart();
    } else if (!isAuthenticated) {
      // Clear cart when user logs out
      setItems([]);
      setError(null);
    }
  }, [isAuthenticated, user]);

  /**
   * Refresh cart from database
   */
  const refreshCart = useCallback(async () => {
    if (!isAuthenticated || !user) return;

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
          .eq("user_id", user.id);

        return { data, error };
      }, "Failed to load cart");

      if (result.success && result.data) {
        setItems(result.data);
      } else if (result.error) {
        setError(formatErrorMessage(result.error));
      }
    } catch (err) {
      setError("Failed to load cart");
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, user, supabase]);

  /**
   * Add item to cart or update quantity if already exists
   */
  const addItem = useCallback(
    async (item: CartItem & { product?: Product }) => {
      if (!isAuthenticated || !user) {
        setError("Please login to add items to cart");
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const result = await supabaseOperation(async () => {
          // Check if item already exists
          const { data: existingItem, error: fetchError } = await supabase
            .from("cart")
            .select("*")
            .eq("user_id", user.id)
            .eq("product_id", item.product_id)
            .single();

          if (fetchError && fetchError.code !== "PGRST116") {
            return { data: null, error: fetchError };
          }

          if (existingItem) {
            // Update quantity
            const { data, error } = await supabase
              .from("cart")
              .update({ quantity: existingItem.quantity + item.quantity })
              .eq("id", existingItem.id)
              .select(`
                *,
                product:products(*)
              `)
              .single();

            return { data, error };
          } else {
            // Insert new item
            const { data, error } = await supabase
              .from("cart")
              .insert({
                user_id: user.id,
                product_id: item.product_id,
                quantity: item.quantity,
              })
              .select(`
                *,
                product:products(*)
              `)
              .single();

            return { data, error };
          }
        }, "Failed to add item to cart");

        if (result.success) {
          await refreshCart(); // Refresh to get updated list
        } else if (result.error) {
          setError(formatErrorMessage(result.error));
        }
      } catch (err) {
        setError("Failed to add item to cart");
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, user, supabase, refreshCart]
  );

  /**
   * Remove item from cart
   */
  const removeItem = useCallback(
    async (itemId: string) => {
      if (!isAuthenticated || !user) {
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
            .eq("user_id", user.id)
            .select();

          return { data, error };
        }, "Failed to remove item from cart");

        if (result.success) {
          await refreshCart();
        } else if (result.error) {
          setError(formatErrorMessage(result.error));
        }
      } catch (err) {
        setError("Failed to remove item from cart");
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, user, supabase, refreshCart]
  );

  /**
   * Update item quantity
   */
  const updateQuantity = useCallback(
    async (itemId: string, quantity: number) => {
      if (!isAuthenticated || !user) {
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
            .eq("user_id", user.id)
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
      } catch (err) {
        setError("Failed to update item quantity");
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, user, supabase, refreshCart, removeItem]
  );

  /**
   * Clear all items from cart
   */
  const clearCart = useCallback(
    async () => {
      if (!isAuthenticated || !user) {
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
            .eq("user_id", user.id)
            .select();

          return { data, error };
        }, "Failed to clear cart");

        if (result.success) {
          await refreshCart();
        } else if (result.error) {
          setError(formatErrorMessage(result.error));
        }
      } catch (err) {
        setError("Failed to clear cart");
      } finally {
        setIsLoading(false);
      }
    },
    [isAuthenticated, user, supabase, refreshCart]
  );

  /**
   * Get total item count
   */
  const getItemCount = useCallback(() => {
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    return count;
  }, [items]);

  /**
   * Get total price of all items in cart
   */
  const getTotalPrice = useCallback(() => {
    const total = items.reduce((sum, item) => {
      const price = item.product?.price || 0;
      return sum + (price * item.quantity);
    }, 0);
    return total;
  }, [items]);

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

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

/**
 * Hook to access cart context
 * @throws Error if used outside of CartProvider
 */
export function useCart(): CartContextType {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}

/**
 * Hook to get cart item count
 */
export function useCartItemCount(): number {
  const { getItemCount } = useCart();
  return getItemCount();
}
