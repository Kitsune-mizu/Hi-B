"use server";

import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { revalidatePath } from "next/cache";
import {
  errorResponse,
  successResponse,
  ERROR_CODES,
  type ActionResponse,
} from "@/lib/server-action-response";

export async function toggleWishlistAction(
  productId: string,
): Promise<ActionResponse<{ added: boolean }>> {
  try {
    const auth = await getAuthenticatedUserSession();
    if (!auth.ok) {
      return errorResponse(
        auth.reason === "unverified"
          ? "Please verify your email address"
          : "Not authenticated",
        ERROR_CODES.UNAUTHORIZED,
      );
    }

    if (!productId || typeof productId !== "string") {
      return errorResponse("Invalid product ID", ERROR_CODES.VALIDATION_ERROR);
    }

    const { supabase, user } = auth;

    const { data: existingItem, error: selectError } = await supabase
      .from("wishlist")
      .select("id")
      .eq("user_id", user.id)
      .eq("product_id", productId)
      .single();

    if (selectError && selectError.code !== "PGRST116") {
      return errorResponse("Database error", ERROR_CODES.DATABASE_ERROR);
    }

    if (existingItem) {
      const { error: deleteError } = await supabase
        .from("wishlist")
        .delete()
        .eq("id", existingItem.id)
        .eq("user_id", user.id);

      if (deleteError) {
        return errorResponse(deleteError.message, ERROR_CODES.DATABASE_ERROR);
      }

      revalidatePath("/", "layout");
      return successResponse({ added: false });
    } else {
      const { error: insertError } = await supabase.from("wishlist").insert({
        user_id: user.id,
        product_id: productId,
      });

      if (insertError) {
        return errorResponse(insertError.message, ERROR_CODES.DATABASE_ERROR);
      }

      revalidatePath("/", "layout");
      return successResponse({ added: true });
    }
  } catch {
    return errorResponse(
      "Failed to update wishlist",
      ERROR_CODES.INTERNAL_ERROR,
    );
  }
}

export async function getWishlistIdsAction(): Promise<ActionResponse<string[]>> {
  try {
    const auth = await getAuthenticatedUserSession();
    if (!auth.ok) {
      return successResponse([]);
    }

    const { supabase, user } = auth;

    const { data, error } = await supabase
      .from("wishlist")
      .select("product_id")
      .eq("user_id", user.id);

    if (error) {
      return errorResponse(error.message, ERROR_CODES.DATABASE_ERROR);
    }

    const wishlistIds = (data || []).map((item) => item.product_id);
    return successResponse(wishlistIds);
  } catch {
    return errorResponse(
      "Failed to fetch wishlist",
      ERROR_CODES.INTERNAL_ERROR,
    );
  }
}
