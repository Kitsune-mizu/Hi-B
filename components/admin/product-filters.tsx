"use client";

import { useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, X, Filter, RotateCcw, Check } from "lucide-react";
import { Card } from "@/components/ui/card";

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

const CATEGORY_OPTIONS = [
  "Backpacks",
  "Tents",
  "Sleeping Bags",
  "Footwear",
  "Clothing",
  "Accessories",
  "Climbing",
  "Navigation",
];

export function ProductFilters({
  onSearch,
  onSort,
  onFilter,
  isLoading,
}: ProductFiltersProps) {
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
        if (value === null || value === "all" || value === "") {
          params.delete(key);
        } else {
          params.set(key, value);
        }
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

    const queryString = createQueryString({
      category: category,
      stock: stockFilter,
      discount: discountFilter,
    });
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
    <div className="space-y-4 select-none">
      {/* Baris Utama: Search & Toggle Filter */}
      <div className="flex gap-3 p-2">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder="Search products, brands, or categories..."
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            disabled={isLoading}
            className="pl-11 pr-10 bg-white border-slate-200 text-slate-800 text-xs font-medium focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none rounded-xl h-11"
          />
          {searchQuery && (
            <button
              onClick={() => handleSearch("")}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-slate-100 transition-colors"
            >
              <X className="w-3.5 h-3.5 text-slate-400" />
            </button>
          )}
        </div>
        
        <Button
          variant={showFilters ? "default" : "outline"}
          size="icon"
          onClick={() => setShowFilters(!showFilters)}
          className={`shrink-0 rounded-xl h-11 w-11 shadow-sm transition-all border ${
            showFilters 
              ? "bg-slate-950 border-slate-950 text-white hover:bg-slate-800" 
              : "bg-white border-slate-200 text-slate-500 hover:text-slate-900 hover:border-slate-300"
          }`}
        >
          <Filter className="w-4 h-4" />
        </Button>
      </div>

      {/* Sort & Advanced Filters Panel */}
      {showFilters && (
        <Card className="p-5 border-slate-200/60 shadow-none bg-slate-50/40 rounded-2xl space-y-5 mx-2 mb-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* Sort */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Sort By</label>
              <Select value={sortValue} onValueChange={handleSort} disabled={isLoading}>
                <SelectTrigger className="bg-white rounded-xl shadow-none border-slate-200 text-xs font-semibold h-10 text-slate-700 focus:ring-1 focus:ring-slate-400">
                  <SelectValue placeholder="Sort..." />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200 shadow-lg">
                  {SORT_OPTIONS.map((option) => (
                    <SelectItem 
                      key={option.value} 
                      value={option.value} 
                      className="rounded-lg font-medium text-xs text-slate-700 focus:bg-slate-50 focus:text-slate-950 transition-colors cursor-pointer"
                    >
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Category Filter */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Category</label>
              <Select value={category} onValueChange={setCategory} disabled={isLoading}>
                <SelectTrigger className="bg-white rounded-xl shadow-none border-slate-200 text-xs font-semibold h-10 text-slate-700 focus:ring-1 focus:ring-slate-400">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200 shadow-lg max-h-60">
                  <SelectItem value="all" className="rounded-lg font-medium text-xs text-slate-700 focus:bg-slate-50 focus:text-slate-950 transition-colors cursor-pointer">
                    All Categories
                  </SelectItem>
                  {CATEGORY_OPTIONS.map((cat) => (
                    <SelectItem 
                      key={cat} 
                      value={cat} 
                      className="rounded-lg font-medium text-xs text-slate-700 focus:bg-slate-50 focus:text-slate-950 transition-colors cursor-pointer"
                    >
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Stock Filter */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Stock Status</label>
              <Select value={stockFilter} onValueChange={setStockFilter} disabled={isLoading}>
                <SelectTrigger className="bg-white rounded-xl shadow-none border-slate-200 text-xs font-semibold h-10 text-slate-700 focus:ring-1 focus:ring-slate-400">
                  <SelectValue placeholder="All Stock" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200 shadow-lg">
                  <SelectItem value="all" className="rounded-lg font-medium text-xs text-slate-700 focus:bg-slate-50 focus:text-slate-950 transition-colors cursor-pointer">All Stock</SelectItem>
                  <SelectItem value="in-stock" className="rounded-lg font-medium text-xs text-slate-700 focus:bg-slate-50 focus:text-slate-950 transition-colors cursor-pointer">In Stock</SelectItem>
                  <SelectItem value="low-stock" className="rounded-lg font-medium text-xs text-slate-700 focus:bg-slate-50 focus:text-slate-950 transition-colors cursor-pointer">Low Stock (&lt; 5)</SelectItem>
                  <SelectItem value="out-of-stock" className="rounded-lg font-medium text-xs text-slate-700 focus:bg-slate-50 focus:text-slate-950 transition-colors cursor-pointer">Out of Stock</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Discount Filter */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Discount Status</label>
              <Select value={discountFilter} onValueChange={setDiscountFilter} disabled={isLoading}>
                <SelectTrigger className="bg-white rounded-xl shadow-none border-slate-200 text-xs font-semibold h-10 text-slate-700 focus:ring-1 focus:ring-slate-400">
                  <SelectValue placeholder="All Products" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200 shadow-lg">
                  <SelectItem value="all" className="rounded-lg font-medium text-xs text-slate-700 focus:bg-slate-50 focus:text-slate-950 transition-colors cursor-pointer">All Products</SelectItem>
                  <SelectItem value="on-sale" className="rounded-lg font-medium text-xs text-slate-700 focus:bg-slate-50 focus:text-slate-950 transition-colors cursor-pointer">On Sale / Discounted</SelectItem>
                  <SelectItem value="regular-price" className="rounded-lg font-medium text-xs text-slate-700 focus:bg-slate-50 focus:text-slate-950 transition-colors cursor-pointer">Regular Price Only</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
          </div>

          {/* Action Buttons Section Container */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200/60">
            <Button 
              variant="outline" 
              onClick={handleReset} 
              className="rounded-xl h-9 px-4 border-slate-200 text-slate-400 hover:border-red-200 hover:bg-red-50/40 hover:text-red-600 transition-all text-xs font-bold uppercase tracking-wider shadow-none"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Reset
            </Button>
            <Button 
              onClick={handleFilterChange} 
              className="bg-slate-950 hover:bg-slate-800 text-white gap-1.5 rounded-xl text-xs font-bold uppercase tracking-wider h-9 px-4 shadow-sm transition-colors"
            >
              <Check className="w-4 h-4" /> Apply Filters
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}