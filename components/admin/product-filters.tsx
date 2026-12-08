"use client";

import { useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, m } from "motion/react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, X, Filter, RotateCcw, Check } from "lucide-react";

interface ProductFiltersProps {
  onSearch: (query: string) => void;
  onSort: (field: string, order: "asc" | "desc") => void;
  onFilter: (filters: any) => void;
  isLoading?: boolean;
}

const SORT_OPTIONS = [
  { value: "created_at-desc", label: "Newest First" },
  { value: "created_at-asc", label: "Oldest First" },
  { value: "name-asc", label: "Name: A to Z" },
  { value: "name-desc", label: "Name: Z to A" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "stock-asc", label: "Stock: Low to High" },
  { value: "stock-desc", label: "Stock: High to Low" },
];

const CATEGORY_OPTIONS = ["Backpacks", "Tents", "Sleeping Bags", "Footwear", "Clothing", "Accessories", "Climbing", "Navigation"];

export function ProductFilters({ onSearch, onSort, onFilter, isLoading }: ProductFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
  const [sortValue, setSortValue] = useState(
    searchParams.get("sortField")
      ? `${searchParams.get("sortField")}-${searchParams.get("sortOrder") || "desc"}`
      : "created_at-desc"
  );
  const [category, setCategory] = useState(searchParams.get("category") || "all");
  const [stockFilter, setStockFilter] = useState(searchParams.get("stock") || "all");
  const [discountFilter, setDiscountFilter] = useState(searchParams.get("discount") || "all");
  const [showFilters, setShowFilters] = useState(false);

  const createQueryString = useCallback(
    (paramsToUpdate: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(paramsToUpdate).forEach(([key, value]) => {
        if (value === null || value === "all" || value === "") params.delete(key);
        else params.set(key, value);
      });
      return params.toString();
    },
    [searchParams]
  );

  const handleSearch = useCallback(
    (value: string) => {
      setSearchQuery(value);
      onSearch(value);
      const queryString = createQueryString({ search: value });
      router.push(`/admin/products${queryString ? `?${queryString}` : ""}`);
    },
    [onSearch, createQueryString, router],
  );

  const handleSort = (value: string) => {
    setSortValue(value);
    const [field, order] = value.split("-") as [string, "asc" | "desc"];
    onSort(field, order);
    const queryString = createQueryString({ sortField: field, sortOrder: order });
    router.push(`/admin/products${queryString ? `?${queryString}` : ""}`);
  };

  const handleFilterChange = () => {
    onFilter({
      category: category !== "all" ? category : null,
      stock: stockFilter !== "all" ? stockFilter : null,
      discount: discountFilter !== "all" ? discountFilter : null,
    });
    const queryString = createQueryString({ category, stock: stockFilter, discount: discountFilter });
    router.push(`/admin/products${queryString ? `?${queryString}` : ""}`);
  };

  const handleReset = () => {
    setSearchQuery("");
    setSortValue("created_at-desc");
    setCategory("all");
    setStockFilter("all");
    setDiscountFilter("all");
    onSearch("");
    onSort("created_at", "desc");
    onFilter({});
    router.push("/admin/products");
  };

  return (
    <div className="space-y-2 select-none">
      <div className="flex gap-2 p-2">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder="QUERY CATALOG // NAME, BRAND, OR CATEGORY..."
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            disabled={isLoading}
            className="pl-10 pr-10 bg-slate-50/50 border-slate-200 text-slate-900 font-mono text-xs focus-visible:ring-0 focus-visible:border-[#E10600] shadow-none rounded-[8px] h-11"
          />
          {searchQuery && (
            <button
              onClick={() => handleSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 hover:bg-slate-200/70 transition-colors"
            >
              <X className="w-3.5 h-3.5 text-slate-500" />
            </button>
          )}
        </div>

        <Button
          variant={showFilters ? "default" : "outline"}
          onClick={() => setShowFilters(!showFilters)}
          className={`shrink-0 rounded-full h-11 px-4 shadow-none transition-all border font-mono text-xs font-bold uppercase tracking-wider gap-2 ${
            showFilters
              ? "bg-slate-950 border-slate-950 text-[#FFE600] hover:bg-slate-900"
              : "bg-white border-slate-200 text-slate-700 hover:text-slate-950 hover:border-slate-400"
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">FILTER</span>
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {showFilters && (
          <m.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="p-5 rounded-[8px] border border-slate-200/80 bg-slate-50/70 space-y-5 mx-2 mb-2 relative overflow-hidden">
              <span className="absolute top-0 left-0 h-[2px] w-12 bg-red-600" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <label className="font-mono text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">SORT ORDER</label>
                  <Select value={sortValue} onValueChange={handleSort} disabled={isLoading}>
                    <SelectTrigger className="bg-white rounded-[8px] shadow-none border-slate-200 hover:border-slate-300 focus:border-[#E10600] font-mono text-xs font-semibold h-10 text-slate-800">
                      <SelectValue placeholder="Sort..." />
                    </SelectTrigger>
                    <SelectContent className="rounded-[8px] border-slate-200 bg-white shadow-xl shadow-slate-900/5 p-1">
                      {SORT_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value} className="rounded-[6px] font-mono text-xs cursor-pointer text-slate-700 focus:bg-slate-100 focus:text-slate-950">
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-mono text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">CATEGORY</label>
                  <Select value={category} onValueChange={setCategory} disabled={isLoading}>
                    <SelectTrigger className="bg-white rounded-[8px] shadow-none border-slate-200 hover:border-slate-300 focus:border-[#E10600] font-mono text-xs font-semibold h-10 text-slate-800">
                      <SelectValue placeholder="All Categories" />
                    </SelectTrigger>
                    <SelectContent className="rounded-[8px] border-slate-200 bg-white shadow-xl shadow-slate-900/5 p-1 max-h-60">
                      <SelectItem value="all" className="rounded-[6px] font-mono text-xs cursor-pointer text-slate-700 focus:bg-slate-100 focus:text-slate-950">All Categories</SelectItem>
                      {CATEGORY_OPTIONS.map((cat) => (
                        <SelectItem key={cat} value={cat} className="rounded-[6px] font-mono text-xs cursor-pointer text-slate-700 focus:bg-slate-100 focus:text-slate-950">{cat}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-mono text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">STOCK LEVEL</label>
                  <Select value={stockFilter} onValueChange={setStockFilter} disabled={isLoading}>
                    <SelectTrigger className="bg-white rounded-[8px] shadow-none border-slate-200 hover:border-slate-300 focus:border-[#E10600] font-mono text-xs font-semibold h-10 text-slate-800">
                      <SelectValue placeholder="All Stock" />
                    </SelectTrigger>
                    <SelectContent className="rounded-[8px] border-slate-200 bg-white shadow-xl shadow-slate-900/5 p-1">
                      <SelectItem value="all" className="rounded-[6px] font-mono text-xs cursor-pointer text-slate-700 focus:bg-slate-100 focus:text-slate-950">All Stock</SelectItem>
                      <SelectItem value="in-stock" className="rounded-[6px] font-mono text-xs cursor-pointer text-slate-700 focus:bg-slate-100 focus:text-slate-950">In Stock</SelectItem>
                      <SelectItem value="low-stock" className="rounded-[6px] font-mono text-xs cursor-pointer text-slate-700 focus:bg-slate-100 focus:text-slate-950">Low Stock (&lt; 5)</SelectItem>
                      <SelectItem value="out-of-stock" className="rounded-[6px] font-mono text-xs cursor-pointer text-slate-700 focus:bg-slate-100 focus:text-slate-950">Out of Stock</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-mono text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">PRICE TIER</label>
                  <Select value={discountFilter} onValueChange={setDiscountFilter} disabled={isLoading}>
                    <SelectTrigger className="bg-white rounded-[8px] shadow-none border-slate-200 hover:border-slate-300 focus:border-[#E10600] font-mono text-xs font-semibold h-10 text-slate-800">
                      <SelectValue placeholder="All Products" />
                    </SelectTrigger>
                    <SelectContent className="rounded-[8px] border-slate-200 bg-white shadow-xl shadow-slate-900/5 p-1">
                      <SelectItem value="all" className="rounded-[6px] font-mono text-xs cursor-pointer text-slate-700 focus:bg-slate-100 focus:text-slate-950">All Products</SelectItem>
                      <SelectItem value="on-sale" className="rounded-[6px] font-mono text-xs cursor-pointer text-slate-700 focus:bg-slate-100 focus:text-slate-950">On Sale / Discounted</SelectItem>
                      <SelectItem value="regular-price" className="rounded-[6px] font-mono text-xs cursor-pointer text-slate-700 focus:bg-slate-100 focus:text-slate-950">Regular Price Only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200/70">
                <Button
                  variant="outline"
                  onClick={handleReset}
                  className="rounded-full h-9 px-4 border-slate-300 text-slate-600 hover:border-red-600 hover:bg-red-50 hover:text-red-600 transition-all font-mono text-xs font-bold uppercase tracking-wider shadow-none"
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> RESET
                </Button>
                <Button
                  onClick={handleFilterChange}
                  className="bg-slate-950 hover:bg-red-600 text-white gap-1.5 rounded-full font-mono text-xs font-bold uppercase tracking-wider h-9 px-5 shadow-none transition-colors"
                >
                  <Check className="w-4 h-4" /> APPLY
                </Button>
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}