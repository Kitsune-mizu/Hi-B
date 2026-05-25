"use client";

import { ProductCard } from "./product-card";
import { useCartActions } from "@/hooks/use-cart-actions";
import { useWishlistActions } from "@/hooks/use-wishlist-actions";
import type { Product } from "@/lib/types";
import { PackageX } from "lucide-react";

interface ProductsGridProps {
  products: Product[];
}

export function ProductsGrid({ products }: ProductsGridProps) {
  const { addToCart } = useCartActions();
  const { toggleWishlist, wishlistIds, isInitialized } = useWishlistActions();

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center bg-slate-50/40 border border-dashed border-slate-200 rounded-2xl p-8">
        <div className="rounded-2xl bg-slate-100 border border-slate-200/60 p-4 mb-4 shadow-sm text-slate-500">
          <PackageX className="h-8 w-8 text-slate-400" />
        </div>
        <h3 className="text-base font-bold text-slate-900 mb-1">No products found</h3>
        <p className="text-slate-400 text-sm max-w-sm font-medium">
          Try adjusting your filters or search terms to explore other gears.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          onAddToCart={addToCart}
          onToggleWishlist={isInitialized ? toggleWishlist : undefined}
          isInWishlist={isInitialized && wishlistIds.includes(product.id)}
        />
      ))}
    </div>
  );
}