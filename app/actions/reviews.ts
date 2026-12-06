"use server";

import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { revalidatePath } from "next/cache";

const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

type AuthenticatedSession = Extract<
  Awaited<ReturnType<typeof getAuthenticatedUserSession>>,
  { ok: true }
>;

type ReviewSessionResult =
  | {
      ok: true;
      supabase: AuthenticatedSession["supabase"];
      user: AuthenticatedSession["user"];
    }
  | {
      ok: false;
      error: string;
    };

async function requireReviewSession(
  actionPhrase: string,
): Promise<ReviewSessionResult> {
  const auth = await getAuthenticatedUserSession();

  if (!auth.ok) {
    if (auth.reason === "service_unavailable") {
      return {
        ok: false,
        error:
          auth.error ||
          "Service temporarily unavailable. Please try again.",
      };
    }

    return {
      ok: false,
      error:
        auth.reason === "unverified"
          ? `Please verify your email address before ${actionPhrase}`
          : "Not authenticated",
    };
  }

  return {
    ok: true,
    supabase: auth.supabase,
    user: auth.user,
  };
}

function validateReviewContent(
  rating: number,
  comment?: string,
): { ok: true; comment: string | null } | { ok: false; error: string } {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return {
      ok: false,
      error: "Rating must be a whole number between 1 and 5",
    };
  }

  const trimmedComment =
    typeof comment === "string" ? comment.trim() : "";

  if (trimmedComment.length > 2000) {
    return {
      ok: false,
      error: "Review comment cannot exceed 2000 characters",
    };
  }

  return {
    ok: true,
    comment: trimmedComment || null,
  };
}

async function verifyOwnedReviewWithinWindow(
  supabase: AuthenticatedSession["supabase"],
  userId: string,
  reviewId: string,
  actionVerb: "edit" | "delete",
  pastParticiple: "edited" | "deleted",
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data: existingReview, error: fetchError } = await supabase
    .from("reviews")
    .select("id, created_at")
    .eq("id", reviewId)
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchError) {
    return { ok: false, error: fetchError.message };
  }

  if (!existingReview) {
    return {
      ok: false,
      error: `Review not found or you do not have permission to ${actionVerb} it`,
    };
  }

  const createdAtMs = new Date(existingReview.created_at).getTime();
  if (
    Number.isNaN(createdAtMs) ||
    Date.now() - createdAtMs > EDIT_WINDOW_MS
  ) {
    return {
      ok: false,
      error: `Reviews can only be ${pastParticiple} within 24 hours of submission`,
    };
  }

  return { ok: true };
}

export async function submitReviewAction(
  productId: string,
  rating: number,
  comment?: string,
  isAnonymous = false,
) {
  const session = await requireReviewSession("submitting a review");
  if (!session.ok) {
    return { error: session.error };
  }

  if (!productId || typeof productId !== "string") {
    return { error: "Invalid product ID" };
  }

  const contentCheck = validateReviewContent(rating, comment);
  if (!contentCheck.ok) {
    return { error: contentCheck.error };
  }

  const { supabase, user } = session;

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
    comment: contentCheck.comment,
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
  const session = await requireReviewSession("editing a review");
  if (!session.ok) {
    return { error: session.error };
  }

  if (!reviewId || typeof reviewId !== "string") {
    return { error: "Invalid review ID" };
  }

  const contentCheck = validateReviewContent(rating, comment);
  if (!contentCheck.ok) {
    return { error: contentCheck.error };
  }

  const { supabase, user } = session;

  const ownershipCheck = await verifyOwnedReviewWithinWindow(
    supabase,
    user.id,
    reviewId,
    "edit",
    "edited",
  );
  if (!ownershipCheck.ok) {
    return { error: ownershipCheck.error };
  }

  const { data: updated, error: updateError } = await supabase
    .from("reviews")
    .update({
      rating,
      comment: contentCheck.comment,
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
  const session = await requireReviewSession("deleting a review");
  if (!session.ok) {
    return { error: session.error };
  }

  if (!reviewId || typeof reviewId !== "string") {
    return { error: "Invalid review ID" };
  }

  const { supabase, user } = session;

  const ownershipCheck = await verifyOwnedReviewWithinWindow(
    supabase,
    user.id,
    reviewId,
    "delete",
    "deleted",
  );
  if (!ownershipCheck.ok) {
    return { error: ownershipCheck.error };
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
