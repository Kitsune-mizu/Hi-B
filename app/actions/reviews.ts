"use server";

import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { revalidatePath } from "next/cache";

const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function submitReviewAction(
  productId: string,
  rating: number,
  comment?: string,
  isAnonymous = false,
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

  // Verify user has at least one delivered order containing this product
  const { data: deliveredItems, error: deliveredError } = await supabase
    .from("order_items")
    .select("order_id, orders!inner(id, user_id, status, created_at)")
    .eq("product_id", productId)
    .eq("orders.user_id", user.id)
    .eq("orders.status", "delivered");

  if (deliveredError) {
    return { error: deliveredError.message };
  }

  const deliveredOrderIds = Array.from(
    new Set(
      (deliveredItems ?? [])
        .map((item) => item.order_id)
        .filter((id): id is string => typeof id === "string"),
    ),
  );

  if (deliveredOrderIds.length === 0) {
    return {
      error:
        "You can only rate this product after your order has been delivered",
    };
  }

  const { data: existingReviews, error: existingError } = await supabase
    .from("reviews")
    .select("id, order_id")
    .eq("user_id", user.id)
    .eq("product_id", productId);

  if (existingError) {
    return { error: existingError.message };
  }

  const reviewedOrderIds = new Set(
    (existingReviews ?? [])
      .map((r) => r.order_id)
      .filter((id): id is string => typeof id === "string"),
  );

  const legacyUnlinkedReviews = (existingReviews ?? []).filter(
    (r) => !r.order_id,
  ).length;

  const eligibleOrderIds = deliveredOrderIds.filter(
    (orderId) => !reviewedOrderIds.has(orderId),
  );

  if (eligibleOrderIds.length <= legacyUnlinkedReviews) {
    return {
      error:
        "You have already submitted a review for each delivered purchase of this product",
    };
  }

  const targetOrderId = eligibleOrderIds[0];

  const { error } = await supabase.from("reviews").insert({
    user_id: user.id,
    product_id: productId,
    order_id: targetOrderId,
    rating,
    comment: trimmedComment || null,
    is_anonymous: Boolean(isAnonymous),
  });

  if (error) return { error: error.message };

  revalidatePath("/products", "layout");
  return { success: true };
}

export async function updateReviewAction(
  reviewId: string,
  rating: number,
  comment?: string,
  isAnonymous = false,
) {
  const auth = await getAuthenticatedUserSession();
  if (!auth.ok) {
    return {
      error:
        auth.reason === "unverified"
          ? "Please verify your email address before editing a review"
          : "Not authenticated",
    };
  }

  if (!reviewId || typeof reviewId !== "string") {
    return { error: "Invalid review ID" };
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

  const { data: existingReview, error: fetchError } = await supabase
    .from("reviews")
    .select("id, created_at")
    .eq("id", reviewId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) return { error: fetchError.message };
  if (!existingReview) {
    return { error: "Review not found or you do not have permission to edit it" };
  }

  const createdAtMs = new Date(existingReview.created_at).getTime();
  if (Number.isNaN(createdAtMs) || Date.now() - createdAtMs > EDIT_WINDOW_MS) {
    return { error: "Reviews can only be edited within 24 hours of submission" };
  }

  const { data: updated, error: updateError } = await supabase
    .from("reviews")
    .update({
      rating,
      comment: trimmedComment || null,
      is_anonymous: Boolean(isAnonymous),
    })
    .eq("id", reviewId)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (updateError) return { error: updateError.message };
  if (!updated) {
    return { error: "Edit window has expired or review could not be updated" };
  }

  revalidatePath("/products", "layout");
  return { success: true };
}

export async function deleteReviewAction(reviewId: string) {
  const auth = await getAuthenticatedUserSession();
  if (!auth.ok) {
    return {
      error:
        auth.reason === "unverified"
          ? "Please verify your email address before deleting a review"
          : "Not authenticated",
    };
  }

  if (!reviewId || typeof reviewId !== "string") {
    return { error: "Invalid review ID" };
  }

  const { supabase, user } = auth;

  const { data: existingReview, error: fetchError } = await supabase
    .from("reviews")
    .select("id, created_at")
    .eq("id", reviewId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError) return { error: fetchError.message };
  if (!existingReview) {
    return { error: "Review not found or you do not have permission to delete it" };
  }

  const createdAtMs = new Date(existingReview.created_at).getTime();
  if (Number.isNaN(createdAtMs) || Date.now() - createdAtMs > EDIT_WINDOW_MS) {
    return { error: "Reviews can only be deleted within 24 hours of submission" };
  }

  const { data, error } = await supabase
    .from("reviews")
    .delete()
    .eq("id", reviewId)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) return { error: error.message };
  if (!data) {
    return { error: "Delete window has expired or review could not be deleted" };
  }

  revalidatePath("/products", "layout");
  return { success: true };
}