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

type CartSessionResult =
  | {
      ok: true;
      supabase: AuthenticatedSession["supabase"];
      user: AuthenticatedSession["user"];
    }
  | {
      ok: false;
      response: ActionResponse<{ message: string }>;
    };

async function requireCartSession(): Promise<CartSessionResult> {
  const auth = await getAuthenticatedUserSession();

  if (!auth.ok) {
    if (auth.reason === "service_unavailable") {
      return {
        ok: false,
        response: errorResponse(
          auth.error || ERROR_MESSAGES.NETWORK_ERROR,
          ERROR_CODES.SERVICE_UNAVAILABLE,
          { retryable: true },
        ),
      };
    }

    return {
      ok: false,
      response: errorResponse(
        auth.reason === "unverified"
          ? "Please verify your email address"
          : "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      ),
    };
  }

  return {
    ok: true,
    supabase: auth.supabase,
    user: auth.user,
  };
}

export async function addToCartAction(
  productId: string,
  quantity: number = 1,
): Promise<ActionResponse<{ message: string }>> {
  try {
    const session = await requireCartSession();
    if (!session.ok) {
      return session.response;
    }

    const { supabase, user } = session;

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

      const { data: updatedItem, error: updateError } = await supabase
        .from("cart")
        .update({ quantity: newQuantity })
        .eq("id", existingItem.id)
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
  } catch (error) {
    console.error("[Cart] addToCartAction exception:", error);
    return errorResponse(
      ERROR_MESSAGES.NETWORK_ERROR,
      ERROR_CODES.INTERNAL_ERROR,
    );
  }
}

export async function updateCartQuantityAction(
  cartItemId: string,
  quantity: number,
): Promise<ActionResponse<{ message: string }>> {
  try {
    const session = await requireCartSession();
    if (!session.ok) {
      return session.response;
    }

    const { supabase, user } = session;

    if (!cartItemId || !Number.isInteger(quantity) || quantity < 0) {
      return errorResponse(
        "Invalid cart item or quantity",
        ERROR_CODES.VALIDATION_ERROR,
      );
    }

    if (quantity === 0) {
      return removeFromCartAction(cartItemId);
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

    const { data: updatedItem, error: updateError } = await supabase
      .from("cart")
      .update({ quantity })
      .eq("id", cartItemId)
      .eq("user_id", user.id)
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

    revalidatePath("/", "layout");
    return successResponse({ message: "Cart updated" });
  } catch (error) {
    console.error("[Cart] updateCartQuantityAction exception:", error);
    return errorResponse(
      ERROR_MESSAGES.NETWORK_ERROR,
      ERROR_CODES.INTERNAL_ERROR,
    );
  }
}

export async function removeFromCartAction(
  cartItemId: string,
): Promise<ActionResponse<{ message: string }>> {
  try {
    const session = await requireCartSession();
    if (!session.ok) {
      return session.response;
    }

    const { supabase, user } = session;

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
  } catch (error) {
    console.error("[Cart] removeFromCartAction exception:", error);
    return errorResponse(
      ERROR_MESSAGES.NETWORK_ERROR,
      ERROR_CODES.INTERNAL_ERROR,
    );
  }
}
