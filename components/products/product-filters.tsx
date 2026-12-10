"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { m, AnimatePresence } from "motion/react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

import { X, SlidersHorizontal, ChevronDown } from "lucide-react";
import { KanjiBounceLoader } from "@/components/loaders/kanji-bounce-loader";
import { cn } from "@/lib/utils";

interface ProductFiltersProps {
  categories: string[];
  brands: string[];
  currentCategory?: string;
  currentBrand?: string;
  currentSort?: string;
  currentMinPrice?: string;
  currentMaxPrice?: string;
  currentDiscount?: string; // Menerima state parameter diskon dari halaman parent
}

export function ProductFilters({
  categories,
  brands,
  currentCategory,
  currentBrand,
  currentSort,
  currentMinPrice,
  currentMaxPrice,
  currentDiscount,
}: ProductFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isLoading, setIsLoading] = useState(false);

  const createQueryString = useCallback(
    (name: string, value: string | null) => {
      const params = new URLSearchParams(searchParams.toString());

      if (value === null || value === "" || value === "all") {
        params.delete(name);
      } else {
        params.set(name, value);
      }
      params.delete("page");

      return params.toString();
    },
    [searchParams],
  );

  const updateFilter = (name: string, value: string | null) => {
    setIsLoading(true);

    const queryString = createQueryString(name, value);

    router.push(`/products${queryString ? `?${queryString}` : ""}`);

    // auto reset loading
    setTimeout(() => {
      setIsLoading(false);
    }, 700);
  };

  const clearAllFilters = () => {
    setIsLoading(true);

    router.push("/products");

    setTimeout(() => {
      setIsLoading(false);
    }, 700);
  };

  const hasActiveFilters =
    currentCategory || currentBrand || currentMinPrice || currentMaxPrice || currentDiscount;

  return (
    <div className="relative space-y-6 rounded-2xl border border-slate-200/70 bg-white/85 backdrop-blur-sm p-4 shadow-sm">
      {/* Filter Header Strip */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#FFE600] ring-1 ring-slate-900/15" />
          <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-slate-500 uppercase">
            FILTER // 絞り込み
          </span>
        </div>
        <span className="font-mono text-[9px] font-semibold text-slate-400">SYS.01</span>
      </div>
      {/* Center Bouncing Kanji Loader */}
      <AnimatePresence>
        {isLoading && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-white/75 backdrop-blur-[2px]"
          >
            <KanjiBounceLoader />
          </m.div>
        )}
      </AnimatePresence>

      {/* Sort Section */}
      <div className="space-y-2">
        <Label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Sort by</Label>

        <Select
          value={currentSort || (searchParams.get("search") ? "relevance" : "newest")}
          onValueChange={(value) =>
            updateFilter("sort", value === "newest" && !searchParams.get("search") ? null : value)
          }
          disabled={isLoading}
        >
          <SelectTrigger className="w-full border-0 bg-slate-100/80 hover:bg-slate-100 data-[state=open]:bg-slate-100 text-slate-700 rounded-full h-10 px-4 shadow-none focus:ring-0 focus-visible:ring-0 transition-colors">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>

          <SelectContent className="rounded-2xl border-0 bg-white p-1.5 shadow-lg">
            <SelectItem value="relevance" className="rounded-xl focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">Best Match (Relevance)</SelectItem>
            <SelectItem value="newest" className="rounded-xl focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">Newest</SelectItem>
            <SelectItem value="price-asc" className="rounded-xl focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">Price: Low to High</SelectItem>
            <SelectItem value="price-desc" className="rounded-xl focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">Price: High to Low</SelectItem>
            <SelectItem value="name-asc" className="rounded-xl focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">Name: A to Z</SelectItem>
            <SelectItem value="name-desc" className="rounded-xl focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">Name: Z to A</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Discount Filter Section */}
      <div className="space-y-2">
        <Label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Offers & Deals</Label>

        <Select
          value={currentDiscount || "all"}
          onValueChange={(value) => updateFilter("discount", value)}
          disabled={isLoading}
        >
          <SelectTrigger className="w-full border-0 bg-slate-100/80 hover:bg-slate-100 data-[state=open]:bg-slate-100 text-slate-700 rounded-full h-10 px-4 shadow-none focus:ring-0 focus-visible:ring-0 transition-colors">
            <SelectValue placeholder="All Products" />
          </SelectTrigger>

          <SelectContent className="rounded-2xl border-0 bg-white p-1.5 shadow-lg">
            <SelectItem value="all" className="rounded-xl focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">All Products</SelectItem>
            <SelectItem value="on-sale" className="rounded-xl focus:bg-red-50 focus:text-slate-950 transition-colors font-bold text-red-600 cursor-pointer">On Sale / Discounts</SelectItem>
            <SelectItem value="regular-price" className="rounded-xl focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">Regular Price Only</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Active Filters Tokens List */}
      {hasActiveFilters && (
        <div className="space-y-2 bg-slate-50/50 p-3 rounded-xl border border-slate-100 shadow-none">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Filters</Label>

            <Button
              variant="ghost"
              size="sm"
              onClick={clearAllFilters}
              className="h-auto p-0 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-transparent"
              disabled={isLoading}
            >
              Clear all
            </Button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {currentCategory && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => updateFilter("category", null)}
                className="h-7 gap-1 text-xs font-medium border border-slate-200/60 bg-white text-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 rounded-full shadow-sm transition-colors"
                disabled={isLoading}
              >
                {currentCategory}
                <X className="h-3 w-3 opacity-60 shrink-0" />
              </Button>
            )}

            {currentBrand && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => updateFilter("brand", null)}
                className="h-7 gap-1 text-xs font-medium border border-slate-200/60 bg-white text-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 rounded-full shadow-sm transition-colors"
                disabled={isLoading}
              >
                {currentBrand}
                <X className="h-3 w-3 opacity-60 shrink-0" />
              </Button>
            )}

            {/* Token Pembatalan Filter Diskon */}
            {currentDiscount && currentDiscount !== "all" && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => updateFilter("discount", null)}
                className="h-7 gap-1 text-xs font-bold border border-red-200 bg-red-50/40 text-red-600 hover:bg-red-50 rounded-full shadow-sm transition-colors"
                disabled={isLoading}
              >
                {currentDiscount === "on-sale" ? "On Sale" : "Regular Price"}
                <X className="h-3 w-3 opacity-80 shrink-0" />
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Filter Accordion Menu Container */}
      <Accordion
        type="multiple"
        defaultValue={["category", "brand", "price"]}
        className="w-full divide-y divide-slate-100"
      >
        {/* Categories Section - Disesuaikan menjadi format "TEXT UPPERCASE / text jepang" */}
        <AccordionItem value="category" className="border-none pb-3">
          <AccordionTrigger className="text-sm font-bold text-slate-800 hover:text-slate-950 transition-colors py-3 flex items-center justify-between uppercase">
            <div className="flex items-center">
              <span>CATEGORY</span>
              <span className="text-red-600 mx-1.5 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">カテゴリー</span>
            </div>
          </AccordionTrigger>

          <AccordionContent className="pt-1 pb-2">
            <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() =>
                    updateFilter(
                      "category",
                      currentCategory === category ? null : category,
                    )
                  }
                  disabled={isLoading}
                  className={cn(
                    "w-full rounded-full px-3 py-2 text-left text-sm font-medium transition-all",
                    currentCategory === category
                      ? "bg-slate-900 font-bold text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                    isLoading && "cursor-not-allowed opacity-50"
                  )}
                >
                  {category}
                </button>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Brands Section - Disesuaikan menjadi format "TEXT UPPERCASE / text jepang" */}
        <AccordionItem value="brand" className="border-none py-3">
          <AccordionTrigger className="text-sm font-bold text-slate-800 hover:text-slate-950 transition-colors py-3 flex items-center justify-between uppercase">
            <div className="flex items-center">
              <span>BRAND</span>
              <span className="text-red-600 mx-1.5 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">ブランド</span>
            </div>
          </AccordionTrigger>

          <AccordionContent className="pt-1 pb-2">
            <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
              {brands.map((brand) => (
                <button
                  key={brand}
                  onClick={() =>
                    updateFilter("brand", currentBrand === brand ? null : brand)
                  }
                  disabled={isLoading}
                  className={cn(
                    "w-full rounded-full px-3 py-2 text-left text-sm font-medium transition-all",
                    currentBrand === brand
                      ? "bg-slate-900 font-bold text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                    isLoading && "cursor-not-allowed opacity-50"
                  )}
                >
                  {brand}
                </button>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Price Range Fields Section - Disesuaikan menjadi format "TEXT UPPERCASE / text jepang" */}
        <AccordionItem value="price" className="border-none py-3">
          <AccordionTrigger className="text-sm font-bold text-slate-800 hover:text-slate-950 transition-colors py-3 flex items-center justify-between uppercase">
            <div className="flex items-center">
              <span>PRICE RANGE</span>
              <span className="text-red-600 mx-1.5 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">価格帯</span>
            </div>
          </AccordionTrigger>

          <AccordionContent className="pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Min
                </Label>
                <Input
                  type="number"
                  placeholder="0"
                  value={currentMinPrice || ""}
                  onChange={(e) => updateFilter("minPrice", e.target.value || null)}
                  className="h-9 rounded-[8px] border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
                  disabled={isLoading}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Max
                </Label>
                <Input
                  type="number"
                  placeholder="1000"
                  value={currentMaxPrice || ""}
                  onChange={(e) => updateFilter("maxPrice", e.target.value || null)}
                  className="h-9 rounded-[8px] border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
                  disabled={isLoading}
                />
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}

interface MobileProductFilterWrapperProps extends ProductFiltersProps {
  children: React.ReactNode;
}

export function MobileProductFilterWrapper({
  children,
  ...filterProps
}: MobileProductFilterWrapperProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeFilterCount = [
    filterProps.currentCategory,
    filterProps.currentBrand,
    filterProps.currentMinPrice,
    filterProps.currentMaxPrice,
    filterProps.currentDiscount && filterProps.currentDiscount !== "all"
      ? filterProps.currentDiscount
      : null,
    filterProps.currentSort && filterProps.currentSort !== "newest"
      ? filterProps.currentSort
      : null,
  ].filter(Boolean).length;

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (containerRef.current?.contains(target)) return;
      if (target.closest("[data-radix-popper-content-wrapper]")) return;
      setIsOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="w-full">
      <div className="flex items-end gap-2.5 lg:block">
        <div className="min-w-0 flex-1">{children}</div>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-controls="mobile-product-filters-panel"
          className={cn(
            "lg:hidden inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-xs font-bold tracking-wider uppercase shadow-sm backdrop-blur-sm transition-colors",
            isOpen || activeFilterCount > 0
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-200/80 bg-white/90 text-slate-700 hover:bg-slate-50"
          )}
        >
          <SlidersHorizontal
            className={cn(
              "h-3.5 w-3.5",
              isOpen || activeFilterCount > 0 ? "text-[#FFE600]" : "text-red-600"
            )}
          />
          <span>Filter</span>
          {activeFilterCount > 0 && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[10px] font-bold text-white">
              {activeFilterCount}
            </span>
          )}
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 transition-transform duration-200",
              isOpen ? "rotate-180 text-white" : "text-slate-400"
            )}
          />
        </button>
      </div>

      {isOpen && (
        <div
          id="mobile-product-filters-panel"
          className="mt-3 w-full text-left lg:hidden"
        >
          <ProductFilters {...filterProps} />
        </div>
      )}
    </div>
  );
}