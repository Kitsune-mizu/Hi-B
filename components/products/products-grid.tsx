"use client";

import { m } from "motion/react";
import { ProductCard } from "./product-card";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";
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
      >
        <EmptyAccentCard
          icon={<PackageX className="h-5 w-5" />}
          title="No Products Found"
          japaneseTitle="商品未検出"
          japaneseSubtitle="該当する商品が見つかりません"
          description="Try adjusting your filters or search terms to explore other gears."
          kanjiWatermark="品"
        />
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
  );
}
