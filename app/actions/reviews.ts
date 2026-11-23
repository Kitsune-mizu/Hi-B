"use server";

import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { revalidatePath } from "next/cache";

export async function submitReviewAction(
  productId: string,
  rating: number,
  comment?: string,
) {
  const auth = await getAuthenticatedUserSession();
  if (!auth.ok) {
    return {
      error:
        auth.reason === "unverified"
          ? "Please verify your email address before submitting a review"
          : "Not authenticated",
    };
  }

  if (!productId || typeof productId !== "string") {
    return { error: "Invalid product ID" };
  }

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { error: "Rating must be a whole number between 1 and 5" };
  }

  const trimmedComment =
    typeof comment === "string" ? comment.trim() : "";

  if (trimmedComment.length > 2000) {
    return { error: "Review comment cannot exceed 2000 characters" };
  }

  const { supabase, user } = auth;

  const { data: existingReview } = await supabase
    .from("reviews")
    .select("id")
    .eq("user_id", user.id)
    .eq("product_id", productId)
    .maybeSingle();

  if (existingReview) {
    return { error: "You have already reviewed this product" };
  }

  const { error } = await supabase.from("reviews").insert({
    user_id: user.id,
    product_id: productId,
    rating,
    comment: trimmedComment || null,
  });

  if (error) return { error: error.message };

  revalidatePath("/products", "layout");
  return { success: true };
}
