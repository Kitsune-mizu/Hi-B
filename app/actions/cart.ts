"use server";

import { revalidatePath } from "next/cache";
import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import {
  successResponse,
  errorResponse,
  ERROR_CODES,
} from "@/lib/server-action-response";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "@/lib/constants";
import type { ActionResponse } from "@/lib/server-action-response";

type AuthenticatedSession = Extract<
  Awaited<ReturnType<typeof getAuthenticatedUserSession>>,
  { ok: true }
>;

type CartSupabase = AuthenticatedSession["supabase"];
type CartUser = AuthenticatedSession["user"];
type CartActionResult = ActionResponse<{ message: string }>;

async function withCartSession(
  actionName: string,
  handler: (supabase: CartSupabase, user: CartUser) => Promise<CartActionResult>,
): Promise<CartActionResult> {
  try {
    const auth = await getAuthenticatedUserSession();

    if (!auth.ok) {
      if (auth.reason === "service_unavailable") {
        return errorResponse(
          auth.error || ERROR_MESSAGES.NETWORK_ERROR,
          ERROR_CODES.SERVICE_UNAVAILABLE,
          { retryable: true },
        );
      }

      return errorResponse(
        auth.reason === "unverified"
          ? "Please verify your email address"
          : "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      );
    }

    return await handler(auth.supabase, auth.user);
  } catch (error) {
    console.error(`[Cart] ${actionName} exception:`, error);
    return errorResponse(
      ERROR_MESSAGES.NETWORK_ERROR,
      ERROR_CODES.INTERNAL_ERROR,
    );
  }
}

async function applyCartQuantityUpdate(
  supabase: CartSupabase,
  filter: { id: string; userId?: string },
  quantity: number,
): Promise<CartActionResult | null> {
  let query = supabase
    .from("cart")
    .update({ quantity })
    .eq("id", filter.id);

  if (filter.userId) {
    query = query.eq("user_id", filter.userId);
  }

  const { data: updatedItem, error: updateError } = await query
    .select("id")
    .maybeSingle();

  if (updateError) {
    return errorResponse(
      ERROR_MESSAGES.NETWORK_ERROR,
      ERROR_CODES.DATABASE_ERROR,
    );
  }

  if (!updatedItem) {
    return errorResponse(
      "Your cart changed during checkout. Please review it and try again.",
      ERROR_CODES.NOT_FOUND,
    );
  }

  return null;
}

export async function addToCartAction(
  productId: string,
  quantity: number = 1,
): Promise<CartActionResult> {
  return withCartSession("addToCartAction", async (supabase, user) => {
    if (!productId || !Number.isInteger(quantity) || quantity < 1) {
      return errorResponse(
        "Invalid product or quantity",
        ERROR_CODES.VALIDATION_ERROR,
      );
    }

    const { data: product, error: productError } = await supabase
      .from("products")
      .select("id, stock")
      .eq("id", productId)
      .single();

    if (productError || !product) {
      return errorResponse(
        ERROR_MESSAGES.PRODUCT_NOT_FOUND,
        ERROR_CODES.NOT_FOUND,
      );
    }

    if (product.stock < quantity) {
      return errorResponse(
        ERROR_MESSAGES.INSUFFICIENT_STOCK,
        ERROR_CODES.INSUFFICIENT_STOCK,
      );
    }

    const { data: existingItem, error: selectError } = await supabase
      .from("cart")
      .select("id, quantity")
      .eq("user_id", user.id)
      .eq("product_id", productId)
      .single();

    if (selectError && selectError.code !== "PGRST116") {
      return errorResponse(
        ERROR_MESSAGES.NETWORK_ERROR,
        ERROR_CODES.DATABASE_ERROR,
      );
    }

    if (existingItem) {
      const newQuantity = existingItem.quantity + quantity;

      if (newQuantity > product.stock) {
        return errorResponse(
          ERROR_MESSAGES.INSUFFICIENT_STOCK,
          ERROR_CODES.INSUFFICIENT_STOCK,
        );
      }

      const updateFailure = await applyCartQuantityUpdate(
        supabase,
        { id: existingItem.id },
        newQuantity,
      );
      if (updateFailure) {
        return updateFailure;
      }
    } else {
      const { error: insertError } = await supabase.from("cart").insert({
        user_id: user.id,
        product_id: productId,
        quantity,
      });

      if (insertError) {
        return errorResponse(
          ERROR_MESSAGES.NETWORK_ERROR,
          ERROR_CODES.DATABASE_ERROR,
        );
      }
    }

    revalidatePath("/", "layout");
    return successResponse({ message: SUCCESS_MESSAGES.CART_ITEM_ADDED });
  });
}

export async function updateCartQuantityAction(
  cartItemId: string,
  quantity: number,
): Promise<CartActionResult> {
  return withCartSession("updateCartQuantityAction", async (supabase, user) => {
    if (!cartItemId || !Number.isInteger(quantity) || quantity < 0) {
      return errorResponse(
        "Invalid cart item or quantity",
        ERROR_CODES.VALIDATION_ERROR,
      );
    }

    if (quantity === 0) {
      const { error: deleteError } = await supabase
        .from("cart")
        .delete()
        .eq("id", cartItemId)
        .eq("user_id", user.id);

      if (deleteError) {
        return errorResponse(
          ERROR_MESSAGES.NETWORK_ERROR,
          ERROR_CODES.DATABASE_ERROR,
        );
      }

      revalidatePath("/", "layout");
      return successResponse({ message: SUCCESS_MESSAGES.CART_ITEM_REMOVED });
    }

    const { data: cartItem, error: selectError } = await supabase
      .from("cart")
      .select("id, product_id")
      .eq("id", cartItemId)
      .eq("user_id", user.id)
      .single();

    if (selectError || !cartItem) {
      return errorResponse("Cart item not found", ERROR_CODES.NOT_FOUND);
    }

    const { data: product, error: productError } = await supabase
      .from("products")
      .select("stock")
      .eq("id", cartItem.product_id)
      .single();

    if (productError || !product || quantity > product.stock) {
      return errorResponse(
        ERROR_MESSAGES.INSUFFICIENT_STOCK,
        ERROR_CODES.INSUFFICIENT_STOCK,
      );
    }

    const updateFailure = await applyCartQuantityUpdate(
      supabase,
      { id: cartItemId, userId: user.id },
      quantity,
    );
    if (updateFailure) {
      return updateFailure;
    }

    revalidatePath("/", "layout");
    return successResponse({ message: "Cart updated" });
  });
}

export async function removeFromCartAction(
  cartItemId: string,
): Promise<CartActionResult> {
  return withCartSession("removeFromCartAction", async (supabase, user) => {
    if (!cartItemId) {
      return errorResponse(
        "Invalid cart item",
        ERROR_CODES.VALIDATION_ERROR,
      );
    }

    const { error: deleteError } = await supabase
      .from("cart")
      .delete()
      .eq("id", cartItemId)
      .eq("user_id", user.id);

    if (deleteError) {
      return errorResponse(
        ERROR_MESSAGES.NETWORK_ERROR,
        ERROR_CODES.DATABASE_ERROR,
      );
    }

    revalidatePath("/", "layout");
    return successResponse({ message: SUCCESS_MESSAGES.CART_ITEM_REMOVED });
  });
}
