import { Suspense } from "react";
import { ProductEditForm } from "@/components/admin/product-edit-form";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";

export default async function AdminEditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: product } = await supabase
    .from("products")
    .select(`
      id,
      name,
      slug,
      brand,
      category,
      price,
      discount_price,
      stock,
      image_url,
      image_urls,
      description,
      tags,
      tax_rate,
      payment_methods,
      created_at,
      updated_at
    `)
    .eq("id", id)
    .single();

  if (!product) {
    notFound();
  }

  return (
    <Suspense fallback={
      <div className="flex items-center justify-center p-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-neutral-200 border-t-neutral-900" />
      </div>
    }>
      <div className="space-y-6 p-6">
        <ProductEditForm mode="edit" product={product} productId={id} />
      </div>
    </Suspense>
  );
}
