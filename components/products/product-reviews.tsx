"use client";

import { useState } from "react";
import { Star, MessageSquarePlus, User, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { formatRelativeTime } from "@/lib/format";
import { submitReviewAction } from "@/app/actions/reviews";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import Link from "next/link";

interface Review {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  users: { id: string; name: string | null } | null;
}

interface ProductReviewsProps {
  productId: string;
  reviews: Review[];
  isLoggedIn: boolean;
}

export function ProductReviews({
  productId,
  reviews,
  isLoggedIn,
}: ProductReviewsProps) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  const averageRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (rating === 0) {
      toast.error("Please select a rating");
      return;
    }

    setIsSubmitting(true);
    const result = await submitReviewAction(productId, rating, comment);

    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success("Review submitted successfully");
      setRating(0);
      setComment("");
      router.refresh();
    }
    setIsSubmitting(false);
  };

  return (
    <div className="space-y-8">
      {/* Reviews Main Header Summary - Ditambahkan aksen garis vertikal merah */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center">
            <span className="text-red-600 mr-2 select-none">|</span>
            Customer Reviews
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
                        : "text-slate-200"
                    )}
                  />
                ))}
              </div>
              <span className="text-sm font-black text-slate-900">{averageRating.toFixed(1)}</span>
              <span className="text-xs font-semibold text-slate-400">
                ({reviews.length} reviews)
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Review Form Area Section */}
      {isLoggedIn ? (
        <form
          onSubmit={handleSubmit}
          className="bg-slate-50/60 border border-slate-100 p-5 md:p-6 rounded-2xl shadow-none"
        >
          <div className="flex items-center gap-2 mb-4">
            <MessageSquarePlus className="h-4 w-4 text-slate-700" />
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Write a Review</h3>
          </div>

          {/* Dynamic Interactive Star Selector */}
          <div className="flex items-center gap-3 mb-5 bg-white border border-slate-200/60 p-3 rounded-xl w-fit shadow-sm">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">Your Rating:</span>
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
                        : "text-slate-200"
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

          <Button 
            type="submit" 
            disabled={isSubmitting}
            className="bg-slate-900 text-white hover:bg-slate-800 h-10 px-5 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors"
          >
            {isSubmitting ? "Submitting..." : "Submit Review"}
          </Button>
        </form>
      ) : (
        /* Fallback Prompt for Guests */
        <div className="flex flex-col items-center justify-center p-6 sm:p-8 bg-slate-50/60 border border-slate-100 rounded-2xl text-center shadow-none max-w-md mx-auto">
          <div className="rounded-full bg-slate-100 border border-slate-200/60 p-3 mb-3 text-slate-400 shadow-sm">
            <Lock className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-slate-700 mb-1">
            Review is Locked
          </p>
          <p className="text-xs font-medium text-slate-400 mb-4 max-w-xs leading-relaxed">
            Sign in to your account to share your experience with this product.
          </p>
          <Button 
            asChild 
            variant="outline" 
            className="w-full sm:w-auto border-slate-200 bg-white text-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 font-bold rounded-xl text-xs h-10 shadow-sm px-6 uppercase tracking-wider transition-all"
          >
            <Link href="/auth/login">Sign In</Link>
          </Button>
        </div>
      )}

      {/* Populated Reviews List Container */}
      {reviews.length === 0 ? (
        <div className="text-center py-12 bg-slate-50/40 border border-dashed border-slate-200 rounded-2xl">
          <p className="text-sm font-medium text-slate-400">
            No reviews yet. Be the first to review this product!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => (
            <div key={review.id} className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm transition-all hover:border-slate-200/80">
              <div className="flex items-start gap-4">
                {/* User Initials Avatar badge */}
                <Avatar className="h-9 w-9 border border-slate-100 rounded-xl bg-slate-50 shrink-0">
                  <AvatarFallback className="bg-slate-900 text-white text-xs font-bold rounded-xl">
                    {review.users?.name ? review.users.name.charAt(0).toUpperCase() : <User className="h-4 w-4" />}
                  </AvatarFallback>
                </Avatar>
                
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div>
                      <p className="font-bold text-sm text-slate-900 truncate">
                        {review.users?.name || "Anonymous User"}
                      </p>
                      
                      {/* Review Static Evaluation Score */}
                      <div className="flex items-center mt-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={cn(
                              "h-3.5 w-3.5",
                              star <= review.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-100"
                            )}
                          />
                        ))}
                      </div>
                    </div>
                    
                    {/* Normalized Created Timestamp */}
                    <span className="text-[11px] font-semibold text-slate-400 tracking-wide uppercase">
                      {formatRelativeTime(review.created_at)}
                    </span>
                  </div>
                  
                  {review.comment && (
                    <p className="mt-3.5 text-sm text-slate-600 leading-relaxed break-words font-medium antialiased">
                      {review.comment}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}