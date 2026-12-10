"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { audiowide } from "@/lib/fonts";
import { toast } from "sonner";
import { Loader2, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";


interface DeleteProductButtonProps {
  productId: string;
  productName: string;
  onDeleteSuccess?: () => void;
}

export function DeleteProductButton({ productId, productName, onDeleteSuccess }: DeleteProductButtonProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/admin/products/${productId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to delete product");
        return;
      }
      toast.success("Product deleted successfully");
      setIsOpen(false);
      onDeleteSuccess?.();
      router.refresh();
    } catch (error) {
      toast.error("An error occurred while deleting the product");
      console.error("[DeleteProductButton] Delete error:", error);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="text-[#E10600] hover:text-[#E10600] transition-colors flex gap-2.5 items-center w-full text-left cursor-pointer"
      >
        <Trash2 className="h-3.5 w-3.5 text-[#E10600] shrink-0" />
        <span>Delete Product</span>
      </button>

      <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
        <AlertDialogContent className="max-w-md w-full bg-white rounded-[8px] border border-slate-300 shadow-xl p-6 overflow-hidden">
          <span className="absolute top-0 left-0 h-[3px] w-24 bg-red-600" />
          <span className="absolute top-0 left-24 h-[3px] w-8 bg-[#FFE600]" />
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-black text-slate-950 tracking-tight flex items-center uppercase">
              <span className={`${audiowide.className} rounded-[4px] bg-[#FFE600] text-black text-[9px] px-1.5 py-0.5 mr-2`}>
                DEL
              </span>
              DELETE PRODUCT <span className="text-red-600 mx-1.5 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">商品削除</span>
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-500 font-mono text-xs leading-relaxed pt-1">
              CONFIRM PERMANENT PURGE OF <span className="font-bold text-slate-950">&quot;{productName}&quot;</span> FROM CATALOG DATABASE. THIS OPERATION CANNOT BE REVERTED.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 pt-3">
            <AlertDialogCancel className="border-slate-300 text-slate-600 hover:bg-slate-100 hover:text-slate-950 h-9 rounded-full font-mono text-xs font-bold uppercase tracking-wider shadow-none">
              CANCEL
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-red-600 text-white hover:bg-red-700 h-9 rounded-full font-mono text-xs font-bold uppercase tracking-wider shadow-none"
            >
              {isDeleting ? (
                <div className="flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0 origin-center" />
                  <span>PURGING...</span>
                </div>
              ) : (
                "CONFIRM DELETE"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
