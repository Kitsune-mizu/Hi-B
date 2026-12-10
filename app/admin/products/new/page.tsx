import { Suspense } from "react";
import { ProductEditForm } from "@/components/admin/product-edit-form";

export const metadata = {
  title: "Add New Product",
  description: "Create a new product for your store",
};

export default function AdminNewProductPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center p-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-200 border-t-neutral-900 shrink-0 origin-center" />
      </div>
    }>
      <div className="space-y-6 p-6">
        <ProductEditForm mode="create" />
      </div>
    </Suspense>
  );
}
