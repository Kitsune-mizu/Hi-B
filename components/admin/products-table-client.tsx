"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";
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
import { ArrowUpDown, ChevronLeft, ChevronRight, Edit, MoreVertical, Plus, Package } from "lucide-react";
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
  const [sorting, setSorting] = useState<SortingState>([
    { id: "created_at", desc: true },
  ]);
  const [filters, setFilters] = useState<{
    category: string | null;
    stock: string | null;
    discount: string | null;
  }>({ category: null, stock: null, discount: null });

  const filteredProducts = useMemo(() => {
    let result = [...products];

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.brand?.toLowerCase().includes(query) ||
          p.category?.toLowerCase().includes(query),
      );
    }

    if (filters.category) {
      result = result.filter((p) => p.category === filters.category);
    }

    if (filters.stock === "in-stock") {
      result = result.filter((p) => p.stock > 0);
    } else if (filters.stock === "low-stock") {
      result = result.filter((p) => p.stock > 0 && p.stock < 5);
    } else if (filters.stock === "out-of-stock") {
      result = result.filter((p) => p.stock === 0);
    }

    if (filters.discount === "on-sale") {
      result = result.filter(
        (p) => p.discount_price && p.discount_price > 0 && p.discount_price < p.price,
      );
    } else if (filters.discount === "regular-price") {
      result = result.filter(
        (p) => !p.discount_price || p.discount_price === 0 || p.discount_price >= p.price,
      );
    }

    return result;
  }, [products, searchQuery, filters]);

  const columns = useMemo<ColumnDef<Product>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => (
          <span
            className="font-bold text-sm text-slate-800 max-w-[200px] truncate block"
            title={row.original.name}
          >
            {row.original.name}
          </span>
        ),
      },
      {
        accessorKey: "brand",
        header: "Brand",
        cell: ({ row }) => (
          <span
            className="text-xs font-semibold text-slate-500 uppercase tracking-wide max-w-[120px] truncate block"
            title={row.original.brand || ""}
          >
            {row.original.brand || <span className="text-slate-200">{"\u2014"}</span>}
          </span>
        ),
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: ({ row }) => (
          <span
            className="text-xs font-semibold text-slate-500 uppercase tracking-wide max-w-[120px] truncate block"
            title={row.original.category || ""}
          >
            {row.original.category || <span className="text-slate-200">{"\u2014"}</span>}
          </span>
        ),
      },
      {
        accessorKey: "price",
        header: "Price",
        cell: ({ row }) => {
          const product = row.original;
          return (
            <div className="text-xs font-bold text-slate-800 font-mono">
              {product.discount_price && product.discount_price < product.price ? (
                <div className="flex flex-col leading-tight">
                  <span className="text-red-600 font-black">
                    {formatPrice(product.discount_price)}
                  </span>
                  <span className="text-[10px] text-slate-400 line-through font-medium">
                    {formatPrice(product.price)}
                  </span>
                </div>
              ) : (
                formatPrice(product.price)
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "stock",
        header: "Stock Qty",
        cell: ({ row }) => {
          const stock = row.original.stock;
          return (
            <Badge
              variant={stock > 0 ? "secondary" : "destructive"}
              className={`font-mono text-[11px] font-bold rounded-md px-1.5 py-0.5 shadow-none border-none select-none ${
                stock > 0 ? "bg-slate-100 text-slate-700" : "bg-red-50 text-red-600"
              }`}
            >
              {stock}
            </Badge>
          );
        },
      },
      {
        id: "status",
        accessorFn: (row) => (row.stock > 0 ? 1 : 0),
        header: "Status",
        cell: ({ row }) => {
          const inStock = row.original.stock > 0;
          return (
            <Badge
              className={`text-[9px] font-black uppercase tracking-wider rounded px-1.5 py-0.5 shadow-none border-none select-none ${
                inStock ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-400"
              }`}
            >
              {inStock ? "In Stock" : "Out of Stock"}
            </Badge>
          );
        },
      },
      {
        accessorKey: "created_at",
        header: () => null,
        cell: () => null,
      },
      {
        id: "actions",
        enableSorting: false,
        header: () => <span className="block text-right">Actions</span>,
        cell: ({ row }) => {
          const product = row.original;
          return (
            <div className="text-right">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-xl border border-slate-200 text-slate-400 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-all shadow-none"
                  >
                    <MoreVertical className="h-3.5 w-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-44 rounded-xl border-slate-200 shadow-lg p-1 bg-white"
                >
                  <DropdownMenuItem
                    asChild
                    className="cursor-pointer font-bold text-xs uppercase tracking-wider text-slate-600 rounded-lg p-2 focus:bg-slate-900 focus:text-white transition-colors"
                  >
                    <Link
                      href={`/admin/products/${product.id}/edit`}
                      className="flex gap-2 items-center"
                    >
                      <Edit className="h-3.5 w-3.5 text-slate-400 group-focus:text-white" />
                      <span>Edit Product</span>
                    </Link>
                  </DropdownMenuItem>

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
            </div>
          );
        },
      },
    ],
    [],
  );

  const table = useReactTable({
    data: filteredProducts,
    columns,
    getRowId: (row) => row.id,
    state: {
      sorting,
      columnVisibility: { created_at: false },
    },
    initialState: {
      pagination: { pageSize: 15 },
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const pageCount = table.getPageCount();
  const pageIndex = table.getState().pagination.pageIndex;

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-7xl mx-auto select-none">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold mb-1 flex items-center uppercase tracking-tight">
            <span className="text-red-600 mr-2 select-none normal-case">|</span>
            PRODUCTS <span className="text-red-600 mx-2 font-bold normal-case">/</span>{" "}
            <span className="normal-case text-2xl font-bold text-slate-700">
              {"\u5546\u54c1\u7ba1\u7406"}
            </span>
          </h1>
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider pl-4">
            Manage your product catalog ({filteredProducts.length} items)
          </p>
        </div>
        <Button
          asChild
          className="gap-2 bg-slate-900 hover:bg-slate-800 text-white shadow-sm h-10 px-5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shrink-0"
        >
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
            setSorting([{ id: field, desc: order === "desc" }]);
          }}
          onFilter={setFilters}
        />
      </div>

      {/* Products Table Card */}
      <Card className="shadow-sm border-slate-200/60 rounded-2xl bg-white overflow-hidden transition-all duration-300">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <Package className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" />
            PRODUCT INVENTORY <span className="text-red-600 mx-1.5 font-bold normal-case">/</span>{" "}
            <span className="normal-case font-bold text-slate-500">
              {"\u5728\u5eab\u4e00\u89a7"}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/60 border-b border-slate-100">
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id} className="hover:bg-transparent border-none">
                    {headerGroup.headers.map((header) => {
                      const canSort = header.column.getCanSort();
                      const isFirst = header.column.id === "name";
                      const isLast = header.column.id === "actions";
                      return (
                        <TableHead
                          key={header.id}
                          className={`font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11 ${
                            isFirst ? "pl-5" : ""
                          } ${isLast ? "text-right pr-5" : ""}`}
                        >
                          {header.isPlaceholder ? null : canSort ? (
                            <button
                              type="button"
                              onClick={header.column.getToggleSortingHandler()}
                              className="inline-flex items-center gap-1 hover:text-slate-800 transition-colors uppercase"
                            >
                              {flexRender(
                                header.column.columnDef.header,
                                header.getContext(),
                              )}
                              <ArrowUpDown className="h-3 w-3 opacity-60" />
                            </button>
                          ) : (
                            flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )
                          )}
                        </TableHead>
                      );
                    })}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows.length > 0 ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      className="border-b border-slate-50 hover:bg-slate-50/40 transition-colors"
                    >
                      {row.getVisibleCells().map((cell) => {
                        const isFirst = cell.column.id === "name";
                        const isLast = cell.column.id === "actions";
                        return (
                          <TableCell
                            key={cell.id}
                            className={`${isFirst ? "pl-5" : ""} ${
                              isLast ? "text-right pr-5" : ""
                            }`}
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={table.getVisibleLeafColumns().length}
                      className="text-center py-16 text-slate-400 bg-slate-50/20"
                    >
                      <div className="max-w-md mx-auto py-4">
                        <EmptyAccentCard
                          icon={<Package className="h-5 w-5" />}
                          title={products.length === 0 ? "No Products Yet" : "No Products Found"}
                          japaneseTitle={
                            products.length === 0
                              ? "\u5546\u54c1\u672a\u767b\u9332"
                              : "\u5546\u54c1\u672a\u691c\u51fa"
                          }
                          japaneseSubtitle={
                            products.length === 0
                              ? "\u767b\u9332\u3055\u308c\u305f\u5546\u54c1\u304c\u3042\u308a\u307e\u305b\u3093"
                              : "\u6761\u4ef6\u306b\u4e00\u81f4\u3059\u308b\u5546\u54c1\u304c\u3042\u308a\u307e\u305b\u3093"
                          }
                          description={
                            products.length === 0
                              ? "No products yet. Add a new product to start building your catalog."
                              : "No products match your current filters."
                          }
                          kanjiWatermark={"\u54c1"}
                          compact
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {pageCount > 1 && (
            <div className="flex items-center justify-between p-4 border-t border-slate-100 bg-slate-50/30">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Showing page{" "}
                <span className="text-slate-900 font-black font-mono">{pageIndex + 1}</span>{" "}
                of <span className="text-slate-900 font-black font-mono">{pageCount}</span>
              </p>
              <div className="flex gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => table.previousPage()}
                  disabled={!table.getCanPreviousPage()}
                  className="h-8 px-2.5 rounded-xl border-slate-200 shadow-none text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:bg-white transition-all disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => table.nextPage()}
                  disabled={!table.getCanNextPage()}
                  className="h-8 px-2.5 rounded-xl border-slate-200 shadow-none text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:bg-white transition-all disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
