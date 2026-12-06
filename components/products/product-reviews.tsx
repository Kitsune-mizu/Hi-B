"use client";

import { useEffect, useState } from "react";
import { m, AnimatePresence } from "motion/react";
import {
  Star,
  MessageSquarePlus,
  User,
  Lock,
  Trash2,
  Pencil,
  PackageCheck,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { formatRelativeTime } from "@/lib/format";
import {
  submitReviewAction,
  updateReviewAction,
  deleteReviewAction,
} from "@/app/actions/reviews";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";

const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

interface Review {
  id: string;
  user_id?: string | null;
  order_id?: string | null;
  is_own_review?: boolean;
  rating: number;
  comment: string | null;
  is_anonymous?: boolean;
  created_at: string;
  updated_at?: string;
  users: { id: string; name: string | null } | null;
}

interface ProductReviewsProps {
  productId: string;
  reviews: Review[];
  isLoggedIn: boolean;
  currentUserId?: string | null;
  hasDeliveredOrder?: boolean;
  remainingReviewCount?: number;
}

export function ProductReviews({
  productId,
  reviews,
  isLoggedIn,
  currentUserId = null,
  hasDeliveredOrder = false,
  remainingReviewCount = 0,
}: ProductReviewsProps) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit state (allowed within 24h)
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [editRating, setEditRating] = useState(0);
  const [editHoverRating, setEditHoverRating] = useState(0);
  const [editComment, setEditComment] = useState("");
  const [editIsAnonymous, setEditIsAnonymous] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  // Delete state (allowed within 24h)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Live clock to hide Edit/Delete immediately once 24h elapses
  const [nowMs, setNowMs] = useState(() => Date.now());
  const router = useRouter();

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => clearInterval(interval);
  }, []);

  const isWithin24Hours = (createdAt: string) => {
    const createdMs = new Date(createdAt).getTime();
    if (Number.isNaN(createdMs)) return false;
    return nowMs - createdMs < EDIT_WINDOW_MS;
  };

  const averageRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : 0;

  const canWriteReview = isLoggedIn && remainingReviewCount > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (rating === 0) {
      toast.error("Please select a rating");
      return;
    }

    setIsSubmitting(true);
    const result = await submitReviewAction(
      productId,
      rating,
      comment,
      isAnonymous,
    );

    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success("Review submitted successfully");
      setRating(0);
      setComment("");
      setIsAnonymous(false);
      router.refresh();
    }
    setIsSubmitting(false);
  };

  const startEditing = (review: Review) => {
    setConfirmDeleteId(null);
    setEditingReviewId(review.id);
    setEditRating(review.rating);
    setEditHoverRating(0);
    setEditComment(review.comment ?? "");
    setEditIsAnonymous(Boolean(review.is_anonymous));
  };

  const cancelEditing = () => {
    setEditingReviewId(null);
    setEditRating(0);
    setEditHoverRating(0);
    setEditComment("");
    setEditIsAnonymous(false);
  };

  const handleUpdate = async (e: React.FormEvent, reviewId: string) => {
    e.preventDefault();

    if (editRating === 0) {
      toast.error("Please select a rating");
      return;
    }

    setIsUpdating(true);
    const result = await updateReviewAction(
      reviewId,
      editRating,
      editComment,
      editIsAnonymous,
    );

    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success("Review updated successfully");
      cancelEditing();
      router.refresh();
    }
    setIsUpdating(false);
  };

  const handleDelete = async (reviewId: string) => {
    setDeletingId(reviewId);
    const result = await deleteReviewAction(reviewId);

    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success("Review deleted successfully");
      setConfirmDeleteId(null);
      if (editingReviewId === reviewId) {
        cancelEditing();
      }
      router.refresh();
    }
    setDeletingId(null);
  };

  return (
    <div id="reviews" className="space-y-8 scroll-mt-24">
      {/* Reviews Main Header Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center flex-wrap uppercase">
            <span className="text-red-600 mr-2 select-none normal-case">|</span>
            <span>CUSTOMER REVIEWS</span>
            <span className="text-red-600 mx-2 font-bold normal-case">/</span>
            <span className="normal-case text-base font-bold text-slate-500">
              カスタマーレビュー
            </span>
          </h2>
          {reviews.length > 0 && (
            <div className="flex items-center gap-2 mt-2 bg-slate-50 border border-slate-100 px-3 py-1.5 rounded-xl w-fit ml-4">
              <div className="flex items-center">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={cn(
                      "h-4 w-4 transition-all",
                      star <= Math.round(averageRating)
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-200",
                    )}
                  />
                ))}
              </div>
              <span className="text-sm font-black text-slate-900">
                {averageRating.toFixed(1)}
              </span>
              <span className="text-xs font-semibold text-slate-400">
                ({reviews.length} reviews)
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Review Form Area Section: Only unlocked for delivered purchases (1 review per purchase) */}
      {!isLoggedIn ? (
        <div className="relative overflow-hidden flex flex-col items-center justify-center p-6 sm:p-8 bg-slate-50/60 border border-slate-100 rounded-2xl text-center shadow-none max-w-md mx-auto">
          <span
            className="absolute -right-2 -bottom-4 text-[110px] font-bold text-slate-200/35 leading-none pointer-events-none select-none z-0"
            aria-hidden="true"
          >
            購
          </span>

          <div className="relative z-10 flex flex-col items-center">
            <div className="rounded-full bg-slate-100 border border-slate-200/60 p-3 mb-3 text-slate-400 shadow-sm">
              <Lock className="h-5 w-5" />
            </div>
            <p className="text-sm font-bold text-slate-800 tracking-tight mb-0.5 flex items-center justify-center flex-wrap">
              <span>Review is Locked</span>
              <span className="text-red-600 mx-1.5 font-bold">/</span>
              <span className="text-xs font-bold text-slate-500">
                レビューロック
              </span>
            </p>
            <span className="text-[10px] font-bold tracking-widest text-slate-400 mb-2.5">
              ログインが必要です
            </span>
            <p className="text-xs font-medium text-slate-400 mb-4 max-w-xs leading-relaxed">
              Sign in and complete a delivered purchase to rate this product.
            </p>
            <Button
              asChild
              variant="outline"
              className="w-full sm:w-auto border-slate-200 bg-white text-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 font-bold rounded-full text-xs h-10 shadow-sm px-6 uppercase tracking-wider transition-all"
            >
              <Link href="/auth/login">Sign In</Link>
            </Button>
          </div>
        </div>
      ) : canWriteReview ? (
        <form
          onSubmit={handleSubmit}
          className="bg-slate-50/60 border border-slate-100 p-5 md:p-6 rounded-2xl shadow-none"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 text-slate-700" />
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center flex-wrap">
                <span>WRITE A REVIEW</span>
                <span className="text-red-600 mx-1.5 font-bold normal-case">/</span>
                <span className="normal-case font-bold text-slate-500">
                  レビューを書く
                </span>
              </h3>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
              <PackageCheck className="h-3.5 w-3.5" />
              <span>
                {remainingReviewCount === 1
                  ? "Verified Purchase (1 review available)"
                  : `Verified Purchase (${remainingReviewCount} reviews available)`}
              </span>
            </span>
          </div>

          {/* Dynamic Interactive Star Selector */}
          <div className="flex items-center gap-3 mb-5 bg-white border border-slate-200/60 p-3 rounded-xl w-fit shadow-sm">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">
              Your Rating:
            </span>
            <div className="flex items-center">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className="p-1 focus:outline-none transition-transform active:scale-95"
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => setRating(star)}
                >
                  <Star
                    className={cn(
                      "h-5 w-5 transition-colors duration-150",
                      star <= (hoverRating || rating)
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-200",
                    )}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* User Review Text Input */}
          <Textarea
            placeholder="Share your experience with this product..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="mb-4 bg-white border-slate-200 text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 rounded-xl p-3 resize-none shadow-sm"
            rows={4}
          />

          <div className="flex items-center space-x-2.5 mb-5 bg-white border border-slate-200 px-3.5 py-2.5 rounded-xl w-fit shadow-sm">
            <Checkbox
              id="anonymous-review"
              checked={isAnonymous}
              onCheckedChange={(checked) => setIsAnonymous(checked === true)}
              className="h-4 w-4 border-2 border-slate-400 bg-white data-[state=checked]:bg-slate-900 data-[state=checked]:border-slate-900"
            />
            <Label
              htmlFor="anonymous-review"
              className="text-xs font-semibold text-slate-700 cursor-pointer select-none flex items-center gap-1.5"
            >
              <span>Hide my name (Anonymous)</span>
              <span className="text-red-600 font-bold">/</span>
              <span className="text-slate-500 font-bold">匿名で投稿</span>
            </Label>
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="bg-slate-900 text-white hover:bg-slate-800 h-10 px-5 rounded-full text-xs font-bold uppercase tracking-wider shadow-sm transition-colors"
          >
            {isSubmitting ? "Submitting..." : "Submit Review"}
          </Button>
        </form>
      ) : hasDeliveredOrder ? (
        <div className="flex items-center justify-between flex-wrap gap-3 bg-slate-50/70 border border-slate-200/70 px-4 py-3.5 rounded-2xl">
          <div className="flex items-center gap-2.5 text-xs text-slate-600">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">
              You have reviewed all delivered purchases for this product. Purchase again to submit another review.
            </span>
          </div>
          <span className="text-[11px] font-bold text-slate-400">
            投稿済み
          </span>
        </div>
      ) : (
        <div className="flex items-center justify-between flex-wrap gap-3 bg-slate-50/70 border border-slate-200/70 px-4 py-3.5 rounded-2xl">
          <div className="flex items-center gap-2.5 text-xs text-slate-600">
            <PackageCheck className="h-4 w-4 text-slate-500 shrink-0" />
            <span className="font-semibold">
              Ratings unlock after you purchase this item and your package is delivered (1 rating per delivered order).
            </span>
          </div>
          <span className="text-[11px] font-bold text-slate-400">
            購入者限定
          </span>
        </div>
      )}

      {/* Populated Reviews List Container */}
      {reviews.length === 0 ? (
        <EmptyAccentCard
          icon={<Star className="h-5 w-5" />}
          title="No Reviews Yet"
          japaneseTitle="レビューなし"
          japaneseSubtitle="レビューはまだありません"
          description="Be the first verified buyer to share your experience with this product!"
          kanjiWatermark="評"
        />
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => {
            const isOwnReview = Boolean(
              isLoggedIn &&
                (review.is_own_review ||
                  (currentUserId && review.user_id === currentUserId)),
            );
            const canModify = isOwnReview && isWithin24Hours(review.created_at);
            const isEditingThis = editingReviewId === review.id && canModify;

            return (
              <div
                key={review.id}
                className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm transition-all hover:border-slate-200/80"
              >
                <div className="flex items-start gap-4">
                  {/* User Initials Avatar badge */}
                  <Avatar className="h-9 w-9 border border-slate-100 rounded-xl bg-slate-50 shrink-0">
                    <AvatarFallback className="bg-slate-900 text-white text-xs font-bold rounded-xl">
                      {!review.is_anonymous && review.users?.name ? (
                        review.users.name.charAt(0).toUpperCase()
                      ) : (
                        <User className="h-4 w-4" />
                      )}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-bold text-sm text-slate-900 truncate">
                            {!review.is_anonymous && review.users?.name
                              ? review.users.name
                              : "Anonymous User"}
                          </p>
                          {review.order_id && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200/60">
                              <PackageCheck className="h-3 w-3" />
                              <span>Verified Purchase</span>
                            </span>
                          )}
                        </div>

                        {/* Review Static Evaluation Score */}
                        {!isEditingThis && (
                          <div className="flex items-center mt-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={cn(
                                  "h-3.5 w-3.5",
                                  star <= review.rating
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-slate-100",
                                )}
                              />
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Created Timestamp & 24h Owner Edit/Delete Actions */}
                      <div className="flex items-center gap-2 self-start sm:self-center">
                        <span className="text-[11px] font-semibold text-slate-400 tracking-wide uppercase">
                          {formatRelativeTime(review.created_at)}
                        </span>

                        {canModify && !isEditingThis && (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditing(review)}
                              title="Edit your review (within 24 hours)"
                              className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-50/70 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>

                            {confirmDeleteId === review.id ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingId === review.id}
                                  onClick={() => handleDelete(review.id)}
                                  className="inline-flex items-center rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700 disabled:opacity-50 transition-colors"
                                >
                                  {deletingId === review.id
                                    ? "Deleting..."
                                    : "Confirm"}
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingId === review.id}
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 transition-colors"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(review.id)}
                                title="Delete your review (within 24 hours)"
                                className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-50/70 px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {isEditingThis ? (
                      <form
                        onSubmit={(e) => handleUpdate(e, review.id)}
                        className="mt-3.5 space-y-3 rounded-xl bg-slate-50/80 border border-slate-200/80 p-4"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                            Update Rating:
                          </span>
                          <div className="flex items-center">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                className="p-0.5 focus:outline-none transition-transform active:scale-95"
                                onMouseEnter={() => setEditHoverRating(star)}
                                onMouseLeave={() => setEditHoverRating(0)}
                                onClick={() => setEditRating(star)}
                              >
                                <Star
                                  className={cn(
                                    "h-4 w-4 transition-colors",
                                    star <= (editHoverRating || editRating)
                                      ? "fill-amber-400 text-amber-400"
                                      : "text-slate-300",
                                  )}
                                />
                              </button>
                            ))}
                          </div>
                        </div>

                        <Textarea
                          placeholder="Update your review comment..."
                          value={editComment}
                          onChange={(e) => setEditComment(e.target.value)}
                          className="bg-white border-slate-200 text-slate-800 text-sm rounded-xl p-3 resize-none"
                          rows={3}
                        />

                        <div className="flex items-center justify-between flex-wrap gap-3">
                          <div className="flex items-center space-x-2">
                            <Checkbox
                              id={`edit-anon-${review.id}`}
                              checked={editIsAnonymous}
                              onCheckedChange={(checked) =>
                                setEditIsAnonymous(checked === true)
                              }
                              className="h-4 w-4 border-2 border-slate-400 bg-white data-[state=checked]:bg-slate-900 data-[state=checked]:border-slate-900"
                            />
                            <Label
                              htmlFor={`edit-anon-${review.id}`}
                              className="text-xs font-semibold text-slate-700 cursor-pointer select-none flex items-center gap-1"
                            >
                              <span>Hide my name (Anonymous)</span>
                              <span className="text-red-600 font-bold">/</span>
                              <span className="text-slate-500 font-bold">
                                匿名で投稿
                              </span>
                            </Label>
                          </div>

                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              disabled={isUpdating}
                              onClick={cancelEditing}
                              className="h-8 px-3 rounded-full text-xs font-semibold"
                            >
                              Cancel
                            </Button>
                            <Button
                              type="submit"
                              disabled={isUpdating}
                              className="h-8 px-4 rounded-full bg-slate-900 text-white hover:bg-slate-800 text-xs font-bold"
                            >
                              {isUpdating ? "Saving..." : "Save Changes"}
                            </Button>
                          </div>
                        </div>
                      </form>
                    ) : (
                      review.comment && (
                        <p className="mt-3.5 text-sm text-slate-600 leading-relaxed break-words font-medium antialiased">
                          {review.comment}
                        </p>
                      )
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}