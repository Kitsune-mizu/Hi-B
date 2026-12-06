"use client";

import { m } from "motion/react";
import { ProductCard } from "./product-card";
import { useCartActions } from "@/hooks/use-cart-actions";
import { useWishlistActions } from "@/hooks/use-wishlist-actions";
import type { Product } from "@/lib/types";

interface RelatedProductsProps {
  products: Product[];
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function RelatedProducts({ products }: RelatedProductsProps) {
  const { addToCart } = useCartActions();
  const { toggleWishlist, wishlistIds, isInitialized } = useWishlistActions();

  if (!products || products.length === 0) return null;

  return (
    <div className="space-y-6">
      {/* Title Header - Ditambahkan aksen garis vertikal merah */}
      <m.h2
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
        className="text-xl font-black text-slate-900 tracking-tight border-b border-slate-100 pb-4 flex items-center"
      >
        <span className="text-red-600 mr-2 select-none">|</span>
        Related Products
      </m.h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {products.map((product, index) => (
          <m.div
            key={product.id}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.1 }}
            transition={{
              duration: 0.4,
              delay: index * 0.05,
              ease: EASE_OUT_EXPO,
            }}
            className="h-full"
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
    </div>
  );
}
