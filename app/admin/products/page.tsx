import { createClient } from "@/lib/supabase/server";
import { Suspense } from "react";
import { ProductsTable } from "@/components/admin/products-table-client";

export default async function AdminProductsPage() {
  const supabase = await createClient();

  const { data: products } = await supabase
    .from("products")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <Suspense fallback={
      <div className="flex items-center justify-center p-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-200 border-t-neutral-900" />
      </div>
    }>
      <ProductsTable products={products || []} />
    </Suspense>
  );
}
