"use client";

import { ProductCard } from "./product-card";
import { useCartActions } from "@/hooks/use-cart-actions";
import { useWishlistActions } from "@/hooks/use-wishlist-actions";
import type { Product } from "@/lib/types";

interface RelatedProductsProps {
  products: Product[];
}

export function RelatedProducts({ products }: RelatedProductsProps) {
  const { addToCart } = useCartActions();
  const { toggleWishlist, wishlistIds, isInitialized } = useWishlistActions();

  if (!products || products.length === 0) return null;

  return (
    <div className="space-y-6">
      {/* Title Header - Ditambahkan aksen garis vertikal merah */}
      <h2 className="text-xl font-black text-slate-900 tracking-tight border-b border-slate-100 pb-4 flex items-center">
        <span className="text-red-600 mr-2 select-none">|</span>
        Related Products
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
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
    </div>
  );
}