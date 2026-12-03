"use client";

import { useState, useEffect, useMemo } from "react";
import { m, useMotionTemplate, useMotionValue } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { Heart, ShoppingCart, Eye, ChevronDown, Loader2, CreditCard, Banknote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Product } from "@/lib/types";
import { isOutOfStock } from "@/lib/utils";
import { formatPrice } from "@/lib/format";
import { getProductImage } from "@/lib/get-product-image";
import { cn } from "@/lib/utils";
import { FloatingCartItem } from "@/components/cart/floating-cart-item";
import { createPortal } from "react-dom";

interface ProductCardProps {
  product: Product & { discount_price?: number | null; payment_methods?: string[] | null };
  onAddToCart?: (productId: string) => void;
  onToggleWishlist?: (productId: string) => void;
  isInWishlist?: boolean;
  showActions?: boolean;
}

export function ProductCard({
  product,
  onAddToCart,
  onToggleWishlist,
  isInWishlist = false,
  showActions = true,
  }: ProductCardProps) {

  const outOfStock = isOutOfStock(product);

  const [showFloatingItem, setShowFloatingItem] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isAdding, setIsAdding] = useState(false);
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);

  const mouseX = useMotionValue(-240);
  const mouseY = useMotionValue(-240);
  const spotlightBackground = useMotionTemplate`radial-gradient(240px circle at ${mouseX}px ${mouseY}px, rgba(255, 230, 0, 0.14), rgba(220, 38, 38, 0.04) 48%, transparent 80%)`;

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  const allImages = useMemo(
    () =>
      product.image_urls && product.image_urls.length > 0
        ? product.image_urls
        : product.image_url
          ? [product.image_url]
          : [],
    [product.image_urls, product.image_url]
  );

  const safeImageIndex =
    allImages.length > 0 ? currentImageIndex % allImages.length : 0;

  const activeImageSrc =
    allImages[safeImageIndex] || getProductImage(product);

  const imageSrc =
    failedImageSrc === activeImageSrc
      ? "/placeholder.png"
      : activeImageSrc;

  // Automatically rotate product images while hovering.
  useEffect(() => {
    if (!isHovering || allImages.length <= 1) return;

    const interval = window.setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % allImages.length);
    }, 2000);

    return () => window.clearInterval(interval);
  }, [isHovering, allImages]);

  const hasDiscount = product.discount_price && product.discount_price < product.price;
  const discountPercentage = hasDiscount 
    ? Math.round(((product.price - product.discount_price!) / product.price) * 100)
    : 0;

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (onAddToCart) {
      setIsAdding(true);
      onAddToCart(product.id);
      
      // Memicu ulang floating item secara bersih
      setShowFloatingItem(false);
      requestAnimationFrame(() => {
        setShowFloatingItem(true);
      });

      // Reset loading state after a short delay
      setTimeout(() => {
        setIsAdding(false);
      }, 500);
    }
  };

  return (
    <>
      {/* Floating animation portal - Sinkron dengan onComplete callback */}
      {showFloatingItem && typeof document !== 'undefined' && (
        createPortal(
          <FloatingCartItem onComplete={() => setShowFloatingItem(false)} />,
          document.body
        )
      )}

      <div 
        className="group relative bg-white border border-slate-200/60 rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-md hover:border-slate-200 flex flex-col h-full"
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => {
          setIsHovering(false);
          setCurrentImageIndex(0);
        }}
      >
        
        {/* Image Media Container */}
        <div className="relative aspect-[4/5] overflow-hidden bg-slate-50 shrink-0">
          {/* Subtle Top-Right Corner Tech Lines */}
          <div aria-hidden="true" className="pointer-events-none select-none absolute top-2.5 right-2.5 z-10 flex flex-col items-end gap-0.5">
            <span className="h-[1.5px] w-3.5 bg-red-600/75 transition-all duration-300 group-hover:w-5" />
            <span className="h-2.5 w-[1.5px] bg-slate-900/25 group-hover:bg-red-600/50 transition-colors" />
          </div>
          <Link href={`/products/${product.slug}`} className="relative block h-full w-full">
            {imageSrc ? (
              <Image
                src={imageSrc || "/placeholder.png"}
                alt={product.name}
                fill
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                quality={85}
                unoptimized
                onError={() => {
                  setFailedImageSrc(activeImageSrc);
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-300">
                <span className="text-4xl font-bold select-none opacity-40">光</span>
              </div>
            )}
          </Link>

          {/* Status & Discount Badges Overlay */}
          <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
            {outOfStock && (
              <Badge className="bg-slate-950 text-white border-none text-[9px] font-bold tracking-wider px-2 py-0.5 rounded shadow-sm">
                SOLD OUT
              </Badge>
            )}
            {product.stock > 0 && product.stock <= 5 && (
              <Badge className="bg-red-600 text-white border-none text-[9px] font-bold tracking-wider px-2 py-0.5 rounded shadow-sm animate-pulse">
                LOW STOCK
              </Badge>
            )}
            {!outOfStock && hasDiscount && (
              <Badge className="bg-red-600 text-white border-none text-[9px] font-black tracking-wider px-2 py-0.5 rounded shadow-sm">
                {discountPercentage}% OFF
              </Badge>
            )}
          </div>

          {/* Quick Actions Panel */}
          {showActions && (
            <div className="absolute inset-x-3 bottom-3 flex gap-2 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 ease-out z-20">
              {onAddToCart && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={outOfStock || isAdding}
                  onClick={handleAddToCart}
                  className="flex-1 bg-slate-900 text-white hover:bg-slate-800 text-xs h-9 rounded-xl font-semibold shadow-sm transition-colors"
                >
                  {isAdding ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                      Adding...
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="h-3.5 w-3.5 mr-1.5" />
                      Add to Cart
                    </>
                  )}
                </Button>
              )}
              
              <Link href={`/products/${product.slug}`} className="shrink-0">
                <Button
                  variant="secondary"
                  size="icon"
                  className="bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-950 border border-slate-200/50 h-9 w-9 rounded-xl shadow-sm transition-colors"
                  title="Quick View"
                >
                  <Eye className="h-4 w-4" />
                  <span className="sr-only">Quick View</span>
                </Button>
              </Link>

              {onToggleWishlist && (
                <Button
                  variant="secondary"
                  size="icon"
                  className="bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-950 border border-slate-200/50 h-9 w-9 rounded-xl shadow-sm transition-colors"
                  onClick={(e) => {
                    e.preventDefault();
                    onToggleWishlist(product.id);
                  }}
                  title={isInWishlist ? "Remove from wishlist" : "Add to wishlist"}
                >
                  <Heart
                    className={cn(
                      "h-4 w-4 transition-colors",
                      isInWishlist ? "fill-red-500 text-red-500" : ""
                    )}
                  />
                  <span className="sr-only">
                    {isInWishlist ? "Remove from wishlist" : "Add to wishlist"}
                  </span>
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Product Details Area */}
        <div className="relative p-4 flex flex-col justify-between flex-1">
          {/* Subtle Bottom-Right Corner Bracket */}
          <span aria-hidden="true" className="pointer-events-none select-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b-[1.5px] border-r-[1.5px] border-slate-300/80 transition-colors duration-300 group-hover:border-red-500/70" />
          <div>
            {product.brand && (
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                {product.brand}
              </p>
            )}

            <div className="group/name">
              {product.name.length > 50 ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="text-left w-full">
                      <h3 className="font-semibold text-sm text-slate-800 leading-snug line-clamp-1 group-hover/name:text-slate-600 transition-colors flex items-center gap-1">
                        {product.name}
                        <ChevronDown className="h-3 w-3 text-slate-400 shrink-0" />
                      </h3>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-64 p-2">
                    <DropdownMenuItem asChild className="cursor-pointer p-2">
                      <Link href={`/products/${product.slug}`} className="text-sm text-slate-800 font-semibold">
                        {product.name}
                      </Link>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Link href={`/products/${product.slug}`} className="block group/link">
                  <h3 className="font-semibold text-sm text-slate-800 leading-snug line-clamp-2 group-hover/link:text-slate-600 transition-colors">
                    {product.name}
                  </h3>
                </Link>
              )}
            </div>
          </div>

          {/* Supported Payment Options */}
          {(() => {
            const methods =
              Array.isArray(product.payment_methods) && product.payment_methods.length > 0
                ? product.payment_methods.map((m) => m.toLowerCase())
                : ["card", "cod"];
            return (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {methods.includes("card") && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-600 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-200/70">
                    <CreditCard className="h-2.5 w-2.5 text-slate-500" />
                    Card
                  </span>
                )}
                {methods.includes("cod") && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50/70 px-2 py-0.5 rounded-md border border-emerald-200/70">
                    <Banknote className="h-2.5 w-2.5 text-emerald-600" />
                    COD
                  </span>
                )}
              </div>
            );
          })()}

          {/* Pricing and Category Tag Element */}
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 mt-4 pt-2 border-t border-dashed border-slate-100">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
              {hasDiscount ? (
                <>
                  <span className="whitespace-nowrap text-sm font-black text-red-600 tracking-tight">
                    {formatPrice(product.discount_price!)}
                  </span>
                  <span className="whitespace-nowrap text-[11px] font-medium text-slate-400 line-through">
                    {formatPrice(product.price)}
                  </span>
                </>
              ) : (
                <span className="whitespace-nowrap text-sm font-black text-slate-900 tracking-tight">
                  {formatPrice(product.price)}
                </span>
              )}
            </div>

            {product.tags && product.tags.length > 0 && (
              <span className="max-w-full shrink-0 whitespace-normal break-words text-[10px] font-semibold text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100">
                {product.tags[0]}
              </span>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
