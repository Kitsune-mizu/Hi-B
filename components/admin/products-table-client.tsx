"use client";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Edit, MoreVertical, Plus, Package } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { DeleteProductButton } from "@/components/admin/delete-product-button";
import { ProductFilters } from "@/components/admin/product-filters";

interface Product {
  id: string;
  name: string;
  brand?: string;
  category?: string;
  price: number;
  discount_price?: number | null;
  stock: number;
  slug: string;
  created_at: string;
}

interface ProductsTableProps {
  products: Product[];
}

export function ProductsTable({ products }: ProductsTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState("created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [filters, setFilters] = useState({ category: null, stock: null, discount: null });

  // Filter and sort products
  const filteredProducts = useMemo(() => {
    let result = products;

    // Apply search
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.brand?.toLowerCase().includes(query) ||
          p.category?.toLowerCase().includes(query),
      );
    }

    // Apply category filter
    if (filters.category) {
      result = result.filter((p) => p.category === filters.category);
    }

    // Apply stock filter
    if (filters.stock === "in-stock") {
      result = result.filter((p) => p.stock > 0);
    } else if (filters.stock === "low-stock") {
      result = result.filter((p) => p.stock > 0 && p.stock < 5);
    } else if (filters.stock === "out-of-stock") {
      result = result.filter((p) => p.stock === 0);
    }

    // Apply discount filter
    if (filters.discount === "on-sale") {
      result = result.filter((p) => p.discount_price && p.discount_price > 0 && p.discount_price < p.price);
    } else if (filters.discount === "regular-price") {
      result = result.filter((p) => !p.discount_price || p.discount_price === 0 || p.discount_price >= p.price);
    }

    // Apply sorting
    result.sort((a, b) => {
      let aVal: any = a[sortField as keyof Product];
      let bVal: any = b[sortField as keyof Product];

      if (typeof aVal === "string") {
        aVal = aVal.toLowerCase();
        bVal = (bVal as string).toLowerCase();
      }

      if (aVal < bVal) return sortOrder === "asc" ? -1 : 1;
      if (aVal > bVal) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });

    return result;
  }, [products, searchQuery, sortField, sortOrder, filters]);

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-7xl mx-auto select-none">
      {/* Header - Format disesuaikan ke | TEXT UPPERCASE / text jepang */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold mb-1 flex items-center uppercase tracking-tight">
            <span className="text-red-600 mr-2 select-none normal-case">|</span>
            PRODUCTS <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-2xl font-bold text-slate-700">商品管理</span>
          </h1>
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider pl-4">
            Manage your product catalog ({filteredProducts.length} items)
          </p>
        </div>
        <Button asChild className="gap-2 bg-slate-900 hover:bg-slate-800 text-white shadow-sm h-10 px-5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shrink-0">
          <Link href="/admin/products/new">
            <Plus className="h-4 w-4" />
            Add Product
          </Link>
        </Button>
      </div>

      {/* Filters Container */}
      <div className="bg-white p-1 rounded-2xl shadow-sm border border-slate-200/60 overflow-hidden">
        <ProductFilters
          onSearch={setSearchQuery}
          onSort={(field, order) => {
            setSortField(field);
            setSortOrder(order);
          }}
          onFilter={setFilters}
        />
      </div>

      {/* Products Table Card pembungkus */}
      <Card className="shadow-sm border-slate-200/60 rounded-2xl bg-white overflow-hidden transition-all duration-300">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
          {/* Format judul TEXT UPPERCASE / text jepang tanpa simbol vertikal */}
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <Package className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" />
            PRODUCT INVENTORY <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">在庫一覧</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/60 border-b border-slate-100">
                <TableRow className="hover:bg-transparent border-none">
                  <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11">Name</TableHead>
                  <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11">Brand</TableHead>
                  <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11">Category</TableHead>
                  <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11">Price</TableHead>
                  <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11">Stock Qty</TableHead>
                  <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11">Status</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11 pr-5">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.length > 0 ? (
                  filteredProducts.map((product) => (
                    <TableRow key={product.id} className="border-b border-slate-50 hover:bg-slate-50/40 transition-colors">
                      <TableCell className="font-bold text-sm text-slate-800 max-w-[200px] truncate pl-5" title={product.name}>
                        {product.name}
                      </TableCell>

                      <TableCell className="text-xs font-semibold text-slate-500 uppercase tracking-wide max-w-[120px] truncate" title={product.brand || ''}>
                        {product.brand || <span className="text-slate-200">—</span>}
                      </TableCell>

                      <TableCell className="text-xs font-semibold text-slate-500 uppercase tracking-wide max-w-[120px] truncate" title={product.category || ''}>
                        {product.category || <span className="text-slate-200">—</span>}
                      </TableCell>
                      
                      <TableCell className="text-xs font-bold text-slate-800 font-mono">
                        {product.discount_price && product.discount_price < product.price ? (
                          <div className="flex flex-col leading-tight">
                            <span className="text-red-600 font-black">{formatPrice(product.discount_price)}</span>
                            <span className="text-[10px] text-slate-400 line-through font-medium">{formatPrice(product.price)}</span>
                          </div>
                        ) : (
                          formatPrice(product.price)
                        )}
                      </TableCell>
                      
                      <TableCell>
                        <Badge
                          variant={product.stock > 0 ? "secondary" : "destructive"}
                          className={`font-mono text-[11px] font-bold rounded-md px-1.5 py-0.5 shadow-none border-none select-none ${
                            product.stock > 0 
                              ? "bg-slate-100 text-slate-700" 
                              : "bg-red-50 text-red-600"
                          }`}
                        >
                          {product.stock}
                        </Badge>
                      </TableCell>
                      
                      <TableCell>
                        <Badge
                          className={`text-[9px] font-black uppercase tracking-wider rounded px-1.5 py-0.5 shadow-none border-none select-none ${
                            product.stock > 0 
                              ? "bg-emerald-50 text-emerald-600" 
                              : "bg-slate-100 text-slate-400"
                          }`}
                        >
                          {product.stock > 0 ? "In Stock" : "Out of Stock"}
                        </Badge>
                      </TableCell>
                      
                      <TableCell className="text-right pr-5">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-xl border border-slate-200 text-slate-400 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-all shadow-none">
                              <MoreVertical className="h-3.5 w-3.5" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44 rounded-xl border-slate-200 shadow-lg p-1 bg-white">
                            {/* Edit Button */}
                            <DropdownMenuItem asChild className="cursor-pointer font-bold text-xs uppercase tracking-wider text-slate-600 rounded-lg p-2 focus:bg-slate-900 focus:text-white transition-colors">
                              <Link
                                href={`/admin/products/${product.id}/edit`}
                                className="flex gap-2 items-center"
                              >
                                <Edit className="h-3.5 w-3.5 text-slate-400 group-focus:text-white" />
                                <span>Edit Product</span>
                              </Link>
                            </DropdownMenuItem>
                            
                            {/* Delete Button */}
                            <DropdownMenuItem 
                              asChild 
                              className="cursor-pointer font-bold text-xs uppercase tracking-wider text-red-600 rounded-lg p-2 focus:text-red-600 focus:bg-red-50/60"
                              onSelect={(e) => e.preventDefault()}
                            >
                              <div className="w-full">
                                <DeleteProductButton
                                  productId={product.id}
                                  productName={product.name}
                                />
                              </div>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="text-center py-16 text-slate-400 bg-slate-50/20"
                    >
                      <div className="max-w-md mx-auto py-4">
                        <EmptyAccentCard
                          icon={<Package className="h-5 w-5" />}
                          title={products.length === 0 ? "No Products Yet" : "No Products Found"}
                          japaneseTitle={
                            products.length === 0
                              ? "商品未登録"
                              : "商品未検出"
                          }
                          japaneseSubtitle={
                            products.length === 0
                              ? "登録された商品がありません"
                              : "条件に一致する商品がありません"
                          }
                          description={
                            products.length === 0
                              ? "No products yet. Add a new product to start building your catalog."
                              : "No products match your current filters."
                          }
                          kanjiWatermark="品"
                          compact
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}