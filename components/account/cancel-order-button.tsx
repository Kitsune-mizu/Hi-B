// components/account/cancel-order-button.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Loader2, XCircle } from "lucide-react";

interface CancelOrderButtonProps {
  orderId: string;
  orderStatus: string;
}

export function CancelOrderButton({
  orderId,
  orderStatus,
}: CancelOrderButtonProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [selectedReason, setSelectedReason] = useState("Ordered wrong product");

  const presetReasons = [
    "Ordered wrong product",
    "Want to change order",
    "Delivery is taking too long",
    "No longer needed",
    "Wrong address",
    "Personal reason",
    "Other",
  ];

  const canCancel = ["pending", "confirmed"].includes(orderStatus);

  const handleCancel = async () => {
    setIsLoading(true);

    try {
      const reasonText =
        selectedReason === "Other"
          ? reason.trim() || "Customer requested order cancellation."
          : reason.trim() || selectedReason;

      const response = await fetch(
        `/api/orders/${orderId}/cancel-request`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: reasonText }),
        },
      );

      if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        throw new Error(
          errorBody?.error || "Failed to request cancellation",
        );
      }

      toast.success("Cancellation request sent to admin.");
      setIsOpen(false);
      router.refresh();
    } catch (error) {
      console.error("Error cancelling order:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to cancel order. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          className="w-full group border-slate-200 text-slate-500 hover:bg-red-50 hover:text-red-600 hover:border-red-200 h-10 rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-sm"
          disabled={!canCancel}
          title={!canCancel ? `Cannot cancel ${orderStatus} orders` : ""}
        >
          <XCircle className="h-4 w-4 mr-2 text-slate-400 group-hover:text-red-600 transition-colors" />
          <span>Cancel Order</span>
          <span className="ml-1 text-slate-400 font-medium normal-case group-hover:text-red-500 transition-colors">
            / キャンセル
          </span>
        </Button>
      </AlertDialogTrigger>
      
      <AlertDialogContent className="max-w-xl w-full bg-white rounded-2xl border border-slate-200/60 shadow-lg p-6">
        <AlertDialogHeader className="pb-2">
          {/* Mengubah format judul menjadi TEXT UPPERCASE / text jepang tanpa simbol vertical */}
          <AlertDialogTitle className="text-base font-black text-slate-900 tracking-tight flex items-center uppercase">
            CANCEL ORDER <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">注文取消</span>
          </AlertDialogTitle>
          <AlertDialogDescription className="text-slate-400 text-xs font-medium leading-relaxed">
            Please select a reason for canceling and confirm your request.
          </AlertDialogDescription>
        </AlertDialogHeader>
        
        <div className="space-y-4 py-2">
          <div className="grid gap-2 grid-cols-2 sm:grid-cols-3">
            {presetReasons.map((option) => (
              <Button
                key={option}
                variant="outline"
                className={`text-xs h-auto py-2.5 px-3 rounded-xl font-bold border break-words whitespace-normal tracking-wide shadow-none transition-all ${
                  selectedReason === option
                    ? "border-red-400 bg-red-50/40 text-red-600 hover:bg-red-50 hover:text-red-600"
                    : "border-slate-200 text-slate-600 bg-white hover:bg-slate-50 hover:text-slate-900"
                }`}
                type="button"
                onClick={() => {
                  setSelectedReason(option);
                  setReason(option === "Other" ? "" : option);
                }}
              >
                {option}
              </Button>
            ))}
          </div>
          
          <div className="space-y-1.5">
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Add more details (optional)"
              className="min-h-[100px] bg-white border-slate-200 text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 rounded-xl p-3 resize-none shadow-sm"
            />
            <p className="text-[11px] font-medium text-slate-400 pl-1">
              Leave blank to use the selected reason.
            </p>
          </div>
        </div>
        
        <AlertDialogFooter className="gap-2 sm:gap-0 pt-2">
          <AlertDialogCancel 
            disabled={isLoading} 
            className="border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 h-10 rounded-xl text-xs font-bold uppercase tracking-wider shadow-none transition-colors"
          >
            Keep Order
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleCancel}
            disabled={isLoading}
            className="bg-red-600 text-white hover:bg-red-700 h-10 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors"
          >
            {isLoading ? (
              <div className="flex items-center justify-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Cancelling...</span>
              </div>
            ) : (
              "Yes, Cancel Order"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}