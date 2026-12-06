"use client";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";

import Link from "next/link";
import { m } from "motion/react";
import { ArrowRight, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/products/product-card";
import type { Product } from "@/lib/types";
import { useCartActions } from "@/hooks/use-cart-actions";
import { useWishlistActions } from "@/hooks/use-wishlist-actions";
import { CyberHudLines } from "@/components/home/neo-tokyo-accents";

interface FeaturedProductsProps {
  products: Product[];
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function FeaturedProducts({ products }: FeaturedProductsProps) {
  const { addToCart } = useCartActions();
  const { toggleWishlist, wishlistIds } = useWishlistActions();

  if (products.length === 0) {
    return (
      <section className="py-16 bg-white relative overflow-hidden">
        <div className="max-w-[1600px] mx-auto px-6 lg:px-10 relative z-10">
          <EmptyAccentCard
            icon={<Package className="h-5 w-5" />}
            title="Collection Underway"
            japaneseTitle="コレクション準備中"
            japaneseSubtitle="新作アイテムを準備しております"
            description="Our latest premium adventure gear is being prepared. Stay tuned."
            kanjiWatermark="蔵"
            className="w-full"
          />
        </div>
      </section>
    );
  }

  return (
    <section className="pt-12 pb-20 md:pt-16 md:pb-24 bg-white relative overflow-hidden">
      <CyberHudLines code="ARCHIVE // DROP-08" japaneseTag="注目装備" />

      {/* Background Kanji & Cyber Marks */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
      >
        <span className="absolute -left-8 top-12 text-[190px] font-black text-slate-100/80 leading-none tracking-tighter">
          新作
        </span>
        <span className="absolute right-6 bottom-6 text-[160px] font-black text-slate-100/70 leading-none tracking-tighter">
          選
        </span>
      </div>

      <div className="max-w-[1600px] mx-auto px-6 lg:px-10 relative z-10">
        {/* Header Section */}
        <m.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="h-0.5 w-6 bg-red-600 rounded-full" />
            <span className="text-[11px] font-bold tracking-[0.25em] text-slate-400 uppercase">
              New Arrivals
            </span>
            <span className="hidden sm:inline-block rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[10px] font-bold text-black tracking-widest leading-none">
              01-08
            </span>
          </div>

          <div className="flex items-end justify-between mb-10">
            <div>
              <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight uppercase">
                FEATURED PRODUCTS{" "}
                <span className="text-red-600 mx-1.5 font-bold normal-case">/</span>{" "}
                <span className="normal-case text-xl md:text-2xl font-bold text-slate-700">
                  注目の商品
                </span>
              </h2>
              <p className="mt-1 text-xs font-medium text-slate-400 tracking-wider">
                Latest gear for your next adventure
              </p>
            </div>

            <Button
              asChild
              variant="outline"
              className="gap-2 hidden sm:flex border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 shadow-sm rounded-full h-10 px-4 text-xs font-semibold tracking-wide transition-colors"
            >
              <Link href="/products">
                View All
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-900" />
              </Link>
            </Button>
          </div>
        </m.div>

        {/* Products Grid Area */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {products.map((product, index) => (
            <m.div
              key={product.id}
              className="h-full"
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{
                duration: 0.45,
                delay: Math.min(index * 0.05, 0.25),
                ease: EASE_OUT_EXPO,
              }}
            >
              <ProductCard
                product={product}
                onAddToCart={addToCart}
                onToggleWishlist={toggleWishlist}
                isInWishlist={wishlistIds.includes(product.id)}
              />
            </m.div>
          ))}
        </div>

        {/* Mobile View All CTA Button */}
        <div className="mt-10 text-center sm:hidden">
          <Button
            asChild
            variant="outline"
            className="w-full gap-2 border-slate-200 text-slate-600 bg-white hover:bg-slate-50 hover:text-slate-900 rounded-full h-11 text-xs font-bold tracking-wide shadow-sm"
          >
            <Link href="/products">
              View All Products
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}