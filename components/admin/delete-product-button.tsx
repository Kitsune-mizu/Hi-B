"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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

export function DeleteProductButton({
  productId,
  productName,
  onDeleteSuccess,
}: DeleteProductButtonProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: "DELETE",
      });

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
      console.error("[v0] Delete error:", error);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="text-red-600 hover:text-red-700 transition-colors flex gap-2 items-center w-full"
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span>Delete Product</span>
      </button>

      <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
        {/* PEMBARUAN: Struktur isi konten AlertDialog diselaraskan dengan standardisasi laci & popup sebelumnya */}
        <AlertDialogContent className="max-w-md w-full bg-white rounded-2xl border border-slate-200/60 shadow-lg p-6">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-black text-slate-900 tracking-tight flex items-center uppercase">
              DELETE PRODUCT <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">商品削除</span>
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-400 text-xs font-medium leading-relaxed">
              Are you sure you want to completely erase <span className="font-bold text-slate-900">&quot;{productName}&quot;</span> from the database? This action is absolute and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-3 pt-2">
            <AlertDialogCancel className="border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 h-9 rounded-xl text-xs font-bold uppercase tracking-wider shadow-none transition-colors">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-red-600 text-white hover:bg-red-700 h-9 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors"
            >
              {isDeleting ? (
                <div className="flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Deleting...</span>
                </div>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}