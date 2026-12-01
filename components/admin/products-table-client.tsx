"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Audiowide } from "next/font/google";
import { m } from "motion/react";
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
import { CyberHudLines, HankoStamp } from "@/components/ui/neo-tokyo-accents";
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

const audiowide = Audiowide({ weight: "400", subsets: ["latin"] });
const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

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
  const [sorting, setSorting] = useState<SortingState>([{ id: "created_at", desc: true }]);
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
    if (filters.category) result = result.filter((p) => p.category === filters.category);
    if (filters.stock === "in-stock") result = result.filter((p) => p.stock > 0);
    else if (filters.stock === "low-stock") result = result.filter((p) => p.stock > 0 && p.stock < 5);
    else if (filters.stock === "out-of-stock") result = result.filter((p) => p.stock === 0);

    if (filters.discount === "on-sale") {
      result = result.filter((p) => p.discount_price && p.discount_price > 0 && p.discount_price < p.price);
    } else if (filters.discount === "regular-price") {
      result = result.filter((p) => !p.discount_price || p.discount_price === 0 || p.discount_price >= p.price);
    }
    return result;
  }, [products, searchQuery, filters]);

  const columns = useMemo<ColumnDef<Product>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => (
          <div className="flex items-center gap-2.5 max-w-[230px]">
            <span className="h-1.5 w-1.5 bg-[#E10600]/80 shrink-0" />
            <span className="font-bold text-sm text-slate-900 truncate" title={row.original.name}>
              {row.original.name}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "brand",
        header: "Brand",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-slate-600 uppercase tracking-wider max-w-[120px] truncate block" title={row.original.brand || ""}>
            {row.original.brand || <span className="text-slate-300">—</span>}
          </span>
        ),
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: ({ row }) => (
          <span className="font-mono text-[11px] font-semibold text-slate-500 uppercase tracking-wider max-w-[120px] truncate block" title={row.original.category || ""}>
            {row.original.category || <span className="text-slate-300">—</span>}
          </span>
        ),
      },
      {
        accessorKey: "price",
        header: "Price",
        cell: ({ row }) => {
          const product = row.original;
          return (
            <div className="text-xs font-bold text-slate-900 font-mono">
              {product.discount_price && product.discount_price < product.price ? (
                <div className="flex flex-col leading-tight">
                  <span className="text-[#E10600] font-black">{formatPrice(product.discount_price)}</span>
                  <span className="text-[10px] text-slate-400 line-through font-medium">{formatPrice(product.price)}</span>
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
              variant="outline"
              className={`font-mono text-[11px] font-black rounded-none px-2 py-0.5 shadow-none select-none ${
                stock === 0
                  ? "bg-red-50 text-[#E10600] border-red-200"
                  : stock < 5
                    ? "bg-[#FFE600]/80 text-black border-amber-400"
                    : "bg-slate-100 text-slate-800 border-slate-200"
              }`}
            >
              {String(stock).padStart(2, "0")}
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
              variant="outline"
              className={`font-mono text-[9px] font-black uppercase tracking-wider rounded-none px-2 py-0.5 shadow-none select-none ${
                inStock ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-500 border-slate-200"
              }`}
            >
              {inStock ? "IN STOCK" : "DEPLETED"}
            </Badge>
          );
        },
      },
      { accessorKey: "created_at", header: () => null, cell: () => null },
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
                    className="h-8 w-8 rounded-none border border-slate-200 text-slate-500 hover:bg-slate-950 hover:text-white hover:border-slate-950 transition-all shadow-none"
                  >
                    <MoreVertical className="h-3.5 w-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44 rounded-none border-slate-200 shadow-lg p-1 bg-white">
                  <DropdownMenuItem
                    asChild
                    className="cursor-pointer font-mono font-bold text-[11px] uppercase tracking-wider text-slate-700 rounded-none p-2 focus:bg-slate-950 focus:text-white transition-colors"
                  >
                    <Link href={`/admin/products/${product.id}/edit`} className="flex gap-2 items-center">
                      <Edit className="h-3.5 w-3.5 text-[#E10600]" />
                      <span>Edit Product</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    asChild
                    className="cursor-pointer font-mono font-bold text-[11px] uppercase tracking-wider text-[#E10600] rounded-none p-2 focus:text-[#E10600] focus:bg-red-50"
                    onSelect={(e) => e.preventDefault()}
                  >
                    <div className="w-full">
                      <DeleteProductButton productId={product.id} productName={product.name} />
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
    state: { sorting, columnVisibility: { created_at: false } },
    initialState: { pagination: { pageSize: 15 } },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const pageCount = table.getPageCount();
  const pageIndex = table.getState().pagination.pageIndex;

  return (
    <div className="space-y-6 p-6 lg:p-8 select-none relative">
      {/* Architectural Corner Framing Ticks */}
      <m.span
        aria-hidden="true"
        initial={{ opacity: 0, x: -4, y: -4 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.4, delay: 0.14, ease: CYBER_EASE }}
        className="pointer-events-none absolute top-3 left-3 h-3 w-3 border-t border-l border-[#E10600]/80"
      />
      <m.span
        aria-hidden="true"
        initial={{ opacity: 0, x: 4, y: -4 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.4, delay: 0.14, ease: CYBER_EASE }}
        className="pointer-events-none absolute top-3 right-3 h-3 w-3 border-t border-r border-slate-400/70"
      />

      {/* Endfield Header Banner */}
      <m.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: CYBER_EASE }}
        className="relative overflow-hidden border border-slate-200/90 bg-white/95 p-6 shadow-2xs"
      >
        <CyberHudLines code="CAT // SECTOR.02" japaneseTag="装備目録" hideBottomLeft />
        <m.span
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.55, ease: CYBER_EASE }}
          style={{ originX: 0 }}
          className="absolute -top-[0.5px] left-0 h-[3px] w-24 bg-[#E10600]"
        />
        <span className="absolute top-2.5 left-3 font-mono text-[10px] font-bold text-[#E10600]">+</span>
        <span className="absolute bottom-2 right-3 font-mono text-[10px] font-bold text-slate-400">+</span>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2.5">
              <m.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.45, delay: 0.08, ease: CYBER_EASE }}
                style={{ originX: 0 }}
                className="h-0.5 w-8 bg-[#E10600]"
              />
              <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
                ARMORY // CATALOG INVENTORY
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className={`${audiowide.className} bg-[#FFE600] px-2.5 py-1 text-xs tracking-[0.2em] text-black leading-none`}>
                02
              </span>
              <h1 className="font-heading text-2xl sm:text-3xl font-black uppercase tracking-tight text-slate-950 flex items-center">
                PRODUCTS <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
                <span className="normal-case text-xl sm:text-2xl font-bold text-slate-600">商品管理</span>
              </h1>
            </div>
            <p className="text-[11px] font-mono text-slate-500 uppercase tracking-[0.18em] mt-2">
              ACTIVE UNITS // {filteredProducts.length} REGISTERED ITEMS
            </p>
          </div>

          <div className="flex items-center gap-4">
            <HankoStamp topChar="装備" bottomChar="目録" subLabel="CAT.02" className="hidden md:inline-flex -rotate-3 bg-white/95" />
            <Button
              asChild
              className="group relative overflow-hidden gap-2 bg-slate-950 hover:bg-slate-900 text-white shadow-sm h-11 px-6 rounded-none border border-slate-950 font-mono text-xs font-bold uppercase tracking-wider transition-colors shrink-0"
            >
              <Link href="/admin/products/new">
                <span className="absolute bottom-0 left-0 h-[3px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
                <Plus className="h-4 w-4 text-[#FFE600]" />
                ADD PRODUCT
              </Link>
            </Button>
          </div>
        </div>
      </m.section>

      {/* Filters Container */}
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, delay: 0.06, ease: CYBER_EASE }}
        className="bg-white p-1 rounded-none shadow-2xs border border-slate-200/90 relative"
      >
        <m.span
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.5, delay: 0.12, ease: CYBER_EASE }}
          style={{ originX: 0 }}
          className="absolute top-0 left-0 h-[2px] w-14 bg-[#E10600]"
        />
        <ProductFilters
          onSearch={setSearchQuery}
          onSort={(field, order) => setSorting([{ id: field, desc: order === "desc" }])}
          onFilter={setFilters}
        />
      </m.div>

      {/* Products Table Card */}
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.12, ease: CYBER_EASE }}
      >
        <Card className="relative shadow-2xs border-slate-200/90 rounded-none bg-white/95 overflow-hidden">
          <m.span
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.55, delay: 0.16, ease: CYBER_EASE }}
            style={{ originX: 0 }}
            className="absolute top-0 left-0 h-[3px] w-20 bg-[#E10600]"
          />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5 flex flex-row items-center justify-between">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}>
                INV
              </span>
              <Package className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              PRODUCT INVENTORY <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">在庫一覧</span>
            </CardTitle>
            <span className="hidden sm:inline font-mono text-[9px] tracking-[0.22em] text-slate-400 uppercase">
              DB.SYNC // LIVE
            </span>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/80 border-b border-slate-200/80">
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id} className="hover:bg-transparent border-none">
                      {headerGroup.headers.map((header) => {
                        const canSort = header.column.getCanSort();
                        const isFirst = header.column.id === "name";
                        const isLast = header.column.id === "actions";
                        return (
                          <TableHead
                            key={header.id}
                            className={`font-mono font-bold text-[10px] uppercase tracking-[0.18em] text-slate-500 h-11 ${isFirst ? "pl-5" : ""} ${isLast ? "text-right pr-5" : ""}`}
                          >
                            {header.isPlaceholder ? null : canSort ? (
                              <button
                                type="button"
                                onClick={header.column.getToggleSortingHandler()}
                                className="inline-flex items-center gap-1 hover:text-[#E10600] transition-colors uppercase"
                              >
                                {flexRender(header.column.columnDef.header, header.getContext())}
                                <ArrowUpDown className="h-3 w-3 opacity-60" />
                              </button>
                            ) : (
                              flexRender(header.column.columnDef.header, header.getContext())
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
                        className="border-b border-slate-100 hover:bg-slate-50/90 transition-colors group relative"
                      >
                        {row.getVisibleCells().map((cell) => {
                          const isFirst = cell.column.id === "name";
                          const isLast = cell.column.id === "actions";
                          return (
                            <TableCell key={cell.id} className={`${isFirst ? "pl-5 relative" : ""} ${isLast ? "text-right pr-5" : ""}`}>
                              {isFirst && (
                                <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#E10600] opacity-0 group-hover:opacity-100 transition-opacity" />
                              )}
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={table.getVisibleLeafColumns().length} className="text-center py-16 text-slate-400 bg-slate-50/20">
                        <div className="max-w-md mx-auto py-4">
                          <EmptyAccentCard
                            icon={<Package className="h-5 w-5" />}
                            title={products.length === 0 ? "No Products Yet" : "No Products Found"}
                            japaneseTitle={products.length === 0 ? "商品未登録" : "商品未検出"}
                            japaneseSubtitle={products.length === 0 ? "登録された商品がありません" : "条件に一致する商品がありません"}
                            description={products.length === 0 ? "Add a new product to start building your catalog." : "No products match your current filters."}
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

            {pageCount > 1 && (
              <div className="flex items-center justify-between p-4 border-t border-slate-200/80 bg-slate-50/50">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  PAGE <span className="text-slate-950 font-black">{pageIndex + 1}</span> / <span className="text-slate-950 font-black">{pageCount}</span>
                </p>
                <div className="flex gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => table.previousPage()}
                    disabled={!table.getCanPreviousPage()}
                    className="h-8 px-3 rounded-none border-slate-200 shadow-none font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 hover:bg-slate-950 hover:text-white transition-all disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5 mr-1" /> PREV
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => table.nextPage()}
                    disabled={!table.getCanNextPage()}
                    className="h-8 px-3 rounded-none border-slate-200 shadow-none font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 hover:bg-slate-950 hover:text-white transition-all disabled:opacity-40"
                  >
                    NEXT <ChevronRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </m.div>
    </div>
  );
}