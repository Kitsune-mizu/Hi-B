"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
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

import { X, Loader2 } from "lucide-react";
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

      {/* CENTER LOADING PILL DIATUR LEBIH MODERN & PREMIUM */}
      <AnimatePresence>
        {isLoading && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/10 backdrop-blur-[2px]"
          >
            <m.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-4 rounded-full border border-slate-800 bg-slate-950 px-6 py-3 shadow-lg select-none"
            >
              <Loader2 className="h-5 w-5 animate-spin text-red-500" />
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-black text-white tracking-widest">
                    UPDATING
                  </span>
                  <span className="text-[9px] font-bold text-slate-950 bg-[#FFE600] px-1.5 py-0.5 rounded">
                    ロード中
                  </span>
                </div>
                <span className="text-[9px] text-slate-400 font-mono tracking-wider mt-0.5">
                  SYS.FETCHING_DATA
                </span>
              </div>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>

      {/* Sort Section */}
      <div className="space-y-2">
        <Label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Sort by</Label>

        <Select
          value={currentSort || "newest"}
          onValueChange={(value) =>
            updateFilter("sort", value === "newest" ? null : value)
          }
          disabled={isLoading}
        >
          <SelectTrigger className="w-full bg-white border-slate-200 text-slate-700 rounded-xl h-10 shadow-sm focus:ring-1 focus:ring-slate-400 focus:border-slate-400">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>

          <SelectContent className="rounded-xl border-slate-200 shadow-md">
            <SelectItem value="newest" className="rounded-lg focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">Newest</SelectItem>
            <SelectItem value="price-asc" className="rounded-lg focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">Price: Low to High</SelectItem>
            <SelectItem value="price-desc" className="rounded-lg focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">Price: High to Low</SelectItem>
            <SelectItem value="name-asc" className="rounded-lg focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">Name: A to Z</SelectItem>
            <SelectItem value="name-desc" className="rounded-lg focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">Name: Z to A</SelectItem>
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
          <SelectTrigger className="w-full bg-white border-slate-200 text-slate-700 rounded-xl h-10 shadow-sm focus:ring-1 focus:ring-slate-400 focus:border-slate-400">
            <SelectValue placeholder="All Products" />
          </SelectTrigger>

          <SelectContent className="rounded-xl border-slate-200 shadow-md">
            <SelectItem value="all" className="rounded-lg focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">All Products</SelectItem>
            <SelectItem value="on-sale" className="rounded-lg focus:bg-red-50 focus:text-slate-950 transition-colors font-bold text-red-600 cursor-pointer">On Sale / Discounts</SelectItem>
            <SelectItem value="regular-price" className="rounded-lg focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer">Regular Price Only</SelectItem>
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
                className="h-7 gap-1 text-xs font-medium border border-slate-200/60 bg-white text-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 rounded-lg shadow-sm transition-colors"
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
                className="h-7 gap-1 text-xs font-medium border border-slate-200/60 bg-white text-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 rounded-lg shadow-sm transition-colors"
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
                className="h-7 gap-1 text-xs font-bold border border-red-200 bg-red-50/40 text-red-600 hover:bg-red-50 rounded-lg shadow-sm transition-colors"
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
                    "w-full rounded-xl px-3 py-2 text-left text-sm font-medium transition-all",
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
                    "w-full rounded-xl px-3 py-2 text-left text-sm font-medium transition-all",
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
                  className="h-9 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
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
                  className="h-9 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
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