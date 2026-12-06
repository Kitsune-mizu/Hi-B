"use client"

import { useState } from "react"
import { SafeImage } from "@/components/ui/safe-image"
import Link from "next/link"
import { m, AnimatePresence } from "motion/react"
import { ChevronRight, Heart, Minus, Plus, ShoppingCart, Truck, Shield, RefreshCw, ChevronLeft, CreditCard, Banknote } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import type { Product } from "@/lib/types"
import { formatPrice } from "@/lib/format"
import { useCartActions } from "@/hooks/use-cart-actions"
import { useWishlistActions } from "@/hooks/use-wishlist-actions"
import { FloatingCartItem } from "@/components/cart/floating-cart-item"
import { createPortal } from "react-dom"
import { cn } from "@/lib/utils"

interface ProductDetailsProps {
  product: Product & { discount_price?: number | null; payment_methods?: string[] | null }
  isInWishlist: boolean
  isLoggedIn: boolean
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1]

export function ProductDetails({ product, isInWishlist: initialWishlist, isLoggedIn }: ProductDetailsProps) {
  const [quantity, setQuantity] = useState(1)
  const [wishlistOverride, setWishlistOverride] = useState<boolean | null>(null)
  const isWishlisted = wishlistOverride ?? initialWishlist
  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const { addToCart, isLoading: cartLoading, showFloatingItem } = useCartActions()
  const { toggleWishlist } = useWishlistActions()
  const [hideFloating, setHideFloating] = useState(false)

  const imageUrls = (
    product.image_urls?.filter(
      (url) => typeof url === "string" && url.trim() !== ""
    ) || []
  );

  if (imageUrls.length === 0 && product.image_url) {
    imageUrls.push(product.image_url);
  }

  const isOutOfStock = product.stock === 0
  const maxQuantity = Math.min(product.stock, 10)

  const handleAddToCart = () => {
    addToCart(product.id, quantity)
  }

  const handleToggleWishlist = () => {
    toggleWishlist(product.id)
    setWishlistOverride(!isWishlisted)
  }

  const hasDiscount = product.discount_price && product.discount_price < product.price;
  const discountPercentage = hasDiscount 
    ? Math.round(((product.price - product.discount_price!) / product.price) * 100)
    : 0;

  return (
    <div className="max-w-[1600px] mx-auto px-2 sm:px-4">
      {/* Floating animation portal */}
      {showFloatingItem && !hideFloating && typeof document !== 'undefined' && (
        createPortal(
          <FloatingCartItem onComplete={() => setHideFloating(true)} />,
          document.body
        )
      )}

      {/* Breadcrumb Modern & Clean */}
      <m.nav
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
        className="flex flex-wrap items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-8 bg-slate-50/60 p-3 rounded-xl border border-slate-100/80 w-fit"
      >
        <Link href="/" className="hover:text-slate-900 transition-colors">Home</Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
        <Link href="/products" className="hover:text-slate-900 transition-colors">Products</Link>
        {product.category && (
          <>
            <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
            <Link href={`/products?category=${product.category}`} className="hover:text-slate-900 transition-colors">
              {product.category}
            </Link>
          </>
        )}
        <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
        <span className="text-slate-800 truncate max-w-[200px]">{product.name}</span>
      </m.nav>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 items-start">
        {/* Product Image Gallery Wrapper */}
        <m.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
          className="relative aspect-square overflow-hidden rounded-[8px] bg-slate-50 border border-slate-200/60 shadow-sm"
        >
          {imageUrls.length > 0 ? (
            <>
              <AnimatePresence mode="wait">
                <m.div
                  key={currentImageIndex}
                  initial={{ opacity: 0.35 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0.35 }}
                  transition={{ duration: 0.22 }}
                  className="relative h-full w-full"
                >
                  <SafeImage
                    src={imageUrls[currentImageIndex]}
                    alt={`${product.name} view ${currentImageIndex + 1}`}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, 50vw"
                    priority
                    quality={90}
                  />
                </m.div>
              </AnimatePresence>
              
              {/* Slider Navigation Controls */}
              {imageUrls.length > 1 && (
                <>
                  <button
                    onClick={() => setCurrentImageIndex((prev) => (prev === 0 ? imageUrls.length - 1 : prev - 1))}
                    className="absolute left-3 top-1/2 -translate-y-1/2 bg-slate-950/40 hover:bg-slate-950/70 text-white p-2 rounded-full backdrop-blur-sm transition-all shadow-sm group z-10"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
                  </button>
                  <button
                    onClick={() => setCurrentImageIndex((prev) => (prev === imageUrls.length - 1 ? 0 : prev + 1))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 bg-slate-950/40 hover:bg-slate-950/70 text-white p-2 rounded-full backdrop-blur-sm transition-all shadow-sm group z-10"
                    aria-label="Next image"
                  >
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </button>
                  
                  {/* Slider Dots Indicator */}
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5 bg-slate-950/20 px-2.5 py-1.5 rounded-full backdrop-blur-sm z-10">
                    {imageUrls.map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => setCurrentImageIndex(idx)}
                        className={cn(
                          "w-2 h-2 rounded-full transition-all",
                          idx === currentImageIndex ? 'bg-red-600 w-4' : 'bg-white/50'
                        )}
                        aria-label={`Go to slide ${idx + 1}`}
                      />
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <SafeImage
              src="/placeholder.png"
              alt={product.name}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 50vw"
              priority
            />
          )}

          {/* Out of stock backdrop overlay */}
          {isOutOfStock && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/80 backdrop-blur-[1px] z-10">
              <Badge variant="destructive" className="text-sm font-bold tracking-wider py-2 px-5 bg-slate-950 text-white border-none rounded-xl shadow-md">
                OUT OF STOCK
              </Badge>
            </div>
          )}
        </m.div>

        {/* Product Meta Info & Ordering Columns */}
        <m.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.06, ease: EASE_OUT_EXPO }}
          className="flex flex-col"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
            {product.brand && <span className="text-slate-500">{product.brand}</span>}
            {product.brand && product.category && <span className="text-slate-300">•</span>}
            {product.category && (
              <Link href={`/products?category=${product.category}`} className="hover:text-slate-900 transition-colors">
                {product.category}
              </Link>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight leading-tight">{product.name}</h1>
          
          {/* Section Render Harga Diskon Bersyarat */}
          <div className="mt-4">
            {hasDiscount ? (
              <div className="flex items-baseline gap-3">
                <p className="text-3xl font-black text-red-600 tracking-tight">
                  {formatPrice(product.discount_price!)}
                </p>
                <p className="text-xl font-medium text-slate-400 line-through">
                  {formatPrice(product.price)}
                </p>
              </div>
            ) : (
              <p className="text-3xl font-black text-red-600 tracking-tight">
                {formatPrice(product.price)}
              </p>
            )}
          </div>

          {/* Stock & Discount Badges Wrapper */}
          <div className="mt-4 flex items-center gap-2">
            {isOutOfStock ? (
              <Badge className="bg-slate-950 text-white border-none rounded-lg text-xs font-bold px-2.5 py-0.5">Out of Stock</Badge>
            ) : product.stock <= 5 ? (
              <Badge className="bg-red-50 border border-red-100 text-red-600 rounded-lg text-xs font-bold px-2.5 py-0.5 animate-pulse">
                Only {product.stock} left in stock
              </Badge>
            ) : (
              <Badge className="bg-emerald-50 border border-emerald-100 text-emerald-600 rounded-lg text-xs font-bold px-2.5 py-0.5">
                In Stock
              </Badge>
            )}

            {/* Render Badge Diskon Persentase Jika Valid */}
            {!isOutOfStock && hasDiscount && (
              <Badge className="bg-red-600 text-white border-none rounded-lg text-xs font-black px-2.5 py-0.5 shadow-sm">
                SAVE {discountPercentage}%
              </Badge>
            )}
          </div>

          {product.description && (
            <p className="mt-6 text-sm text-slate-600 leading-relaxed antialiased">
              {product.description}
            </p>
          )}

          {product.tags && product.tags.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-1.5">
              {product.tags.map((tag) => (
                <Badge key={tag} variant="outline" className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md border-slate-200 text-slate-500 bg-slate-50/50">
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          {/* Available Payment Methods */}
          {(() => {
            const methods =
              Array.isArray(product.payment_methods) && product.payment_methods.length > 0
                ? product.payment_methods.map((m) => m.toLowerCase())
                : ["card", "cod"];
            return (
              <div className="mt-5 rounded-xl border border-slate-200/70 bg-slate-50/60 p-3.5">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2 flex items-center">
                  <span>AVAILABLE PAYMENT METHODS</span>
                  <span className="text-red-600 mx-1.5 font-bold normal-case">/</span>
                  <span className="normal-case font-bold text-slate-500">お支払い方法</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {methods.includes("card") && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700">
                      <CreditCard className="h-3.5 w-3.5 text-slate-600" />
                      Credit / Debit Card
                    </span>
                  )}
                  {methods.includes("cod") && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-1 text-xs font-bold text-emerald-700">
                      <Banknote className="h-3.5 w-3.5 text-emerald-600" />
                      Cash on Delivery (COD)
                    </span>
                  )}
                </div>
              </div>
            );
          })()}

          <Separator className="my-6 bg-slate-100" />

          {/* Quantity Selector Section */}
          {!isOutOfStock && (
            <div className="flex items-center gap-4 mb-6">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Quantity</span>
              <div className="flex items-center border border-slate-200 bg-white rounded-[8px] overflow-hidden h-10 shadow-sm">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-full w-10 text-slate-500 hover:bg-red-50 hover:text-red-600 rounded-none border-r border-slate-100 transition-colors"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  disabled={quantity <= 1}
                >
                  <Minus className="h-3.5 w-3.5" />
                </Button>
                <span className="w-12 text-center text-sm font-bold text-slate-900 select-none">{quantity}</span>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-full w-10 text-slate-500 hover:bg-red-50 hover:text-red-600 rounded-none border-l border-slate-100 transition-colors"
                  onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                  disabled={quantity >= maxQuantity}
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}

          {/* Action Buttons Panel */}
          <div className="flex gap-3">
            <Button 
              size="lg" 
              className="flex-1 gap-2 bg-slate-900 text-white hover:bg-slate-800 h-12 rounded-full text-xs font-bold uppercase tracking-wider shadow-sm transition-colors"
              onClick={handleAddToCart}
              disabled={isOutOfStock || cartLoading}
            >
              <ShoppingCart className="h-4 w-4" />
              {isOutOfStock ? "Out of Stock" : "Add to Cart"}
            </Button>

            <Button 
              size="lg" 
              variant="outline" 
              onClick={handleToggleWishlist}
              className={cn(
                "h-12 w-12 p-0 rounded-full border-slate-200 bg-white shadow-sm transition-all",
                isWishlisted 
                  ? "bg-rose-50/60 border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700" 
                  : "text-slate-400 hover:bg-slate-50 hover:text-slate-900 hover:border-slate-300"
              )}
              title={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
            >
              <Heart className={cn("h-4 w-4 transition-transform active:scale-90", isWishlisted && "fill-rose-500 text-rose-600")} />
            </Button>
          </div>

          {/* Guarantee Badges Row Grid */}
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="flex items-center gap-3 text-xs font-medium text-slate-600 bg-slate-50/60 p-3 rounded-xl border border-slate-100/80">
              <Truck className="h-4 w-4 text-red-600 shrink-0" />
              <span>Free shipping over $100</span>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium text-slate-600 bg-slate-50/60 p-3 rounded-xl border border-slate-100/80">
              <Shield className="h-4 w-4 text-red-600 shrink-0" />
              <span>2-year warranty built-in</span>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium text-slate-600 bg-slate-50/60 p-3 rounded-xl border border-slate-100/80">
              <RefreshCw className="h-4 w-4 text-red-600 shrink-0" />
              <span>30-day hassle-free returns</span>
            </div>
          </div>
        </m.div>
      </div>
    </div>
  )
}
