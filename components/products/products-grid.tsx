"use client";

import { m } from "motion/react";
import { ProductCard } from "./product-card";
import { useCartActions } from "@/hooks/use-cart-actions";
import { useWishlistActions } from "@/hooks/use-wishlist-actions";
import type { Product } from "@/lib/types";
import { PackageX } from "lucide-react";

interface ProductsGridProps {
  products: Product[];
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function ProductsGrid({ products }: ProductsGridProps) {
  const { addToCart } = useCartActions();
  const { toggleWishlist, wishlistIds, isInitialized } = useWishlistActions();

  if (products.length === 0) {
    return (
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
        className="flex flex-col items-center justify-center py-16 text-center bg-slate-50/40 border border-dashed border-slate-200 rounded-2xl p-8"
      >
        <div className="rounded-2xl bg-slate-100 border border-slate-200/60 p-4 mb-4 shadow-sm text-slate-500">
          <PackageX className="h-8 w-8 text-slate-400" />
        </div>
        <h3 className="text-base font-bold text-slate-900 mb-1">No products found</h3>
        <p className="text-slate-400 text-sm max-w-sm font-medium">
          Try adjusting your filters or search terms to explore other gears.
        </p>
      </m.div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
      {products.map((product, index) => (
        <m.div
          key={product.id}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.08 }}
          transition={{
            duration: 0.4,
            delay: Math.min(index * 0.04, 0.24),
            ease: EASE_OUT_EXPO,
          }}
        >
          <ProductCard
            product={product}
            onAddToCart={addToCart}
            onToggleWishlist={isInitialized ? toggleWishlist : undefined}
            isInWishlist={isInitialized && wishlistIds.includes(product.id)}
          />
        </m.div>
      ))}
    </div>
  );
}
