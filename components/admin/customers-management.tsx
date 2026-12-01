"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Audiowide } from "next/font/google";
import { m } from "motion/react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";
import { CyberHudLines, HankoStamp } from "@/components/ui/neo-tokyo-accents";
import {
  ArrowUpDown,
  Users,
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
} from "lucide-react";

const audiowide = Audiowide({ weight: "400", subsets: ["latin"] });
const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

interface Customer {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  role: string;
  created_at: string;
  orders: { count: number }[];
}

const PAGE_SIZE = 20;

export function CustomersManagement() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [sorting, setSorting] = useState<SortingState>([]);

  const fetchCustomers = useCallback(
    async (searchTerm: string = "", page: number = 0) => {
      try {
        setIsLoading(true);

        const params = new URLSearchParams({
          search: searchTerm,
          limit: PAGE_SIZE.toString(),
          offset: (page * PAGE_SIZE).toString(),
        });

        const response = await fetch(`/api/admin/customers?${params}`);

        if (!response.ok) {
          throw new Error("Failed to fetch customers");
        }

        const data = await response.json();

        setCustomers(data.customers);
        setTotalCount(data.total);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCurrentPage(0);
      void fetchCustomers(search, 0);
    }, search ? 400 : 0);

    return () => window.clearTimeout(timer);
  }, [fetchCustomers, search]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
  };

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    fetchCustomers(search, newPage);
  };

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const columns = useMemo<ColumnDef<Customer>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => (
          <div className="flex items-center gap-2.5">
            <span className="h-1.5 w-1.5 bg-[#E10600]/80 shrink-0" />
            <span className="font-bold text-sm text-slate-950">
              {row.original.name || (
                <span className="font-mono text-xs text-slate-400 font-medium uppercase">
                  UNREGISTERED_NAME
                </span>
              )}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "email",
        header: "Email",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium text-slate-600">
            {row.original.email || "\u2014"}
          </span>
        ),
      },
      {
        accessorKey: "phone",
        enableSorting: false,
        header: "Phone",
        cell: ({ row }) => (
          <span className="text-xs font-semibold font-mono text-slate-600">
            {row.original.phone || (
              <span className="text-slate-300 font-sans font-medium">{"\u2014"}</span>
            )}
          </span>
        ),
      },
      {
        id: "orders_count",
        accessorFn: (row) => row.orders?.[0]?.count || 0,
        header: () => <span className="block text-center">Orders Placed</span>,
        cell: ({ row }) => {
          const count = row.original.orders?.[0]?.count || 0;
          return (
            <div className="text-center">
              <Badge
                className={`font-mono text-[11px] font-black rounded-none px-2 py-0.5 shadow-none select-none ${
                  count > 0
                    ? "bg-slate-950 text-[#FFE600] border-slate-950"
                    : "bg-slate-100 text-slate-500 border-slate-200"
                }`}
                variant="outline"
              >
                {String(count).padStart(2, "0")}
              </Badge>
            </div>
          );
        },
      },
      {
        accessorKey: "created_at",
        header: "Joined Date",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {new Date(row.original.created_at).toLocaleDateString("en-US", {
              year: "numeric",
              month: "short",
              day: "numeric",
            })}
          </span>
        ),
      },
      {
        id: "action",
        enableSorting: false,
        header: () => <span className="block text-right">Action</span>,
        cell: ({ row }) => (
          <div className="text-right">
            <Button
              variant="outline"
              size="sm"
              asChild
              className="h-8 border-slate-300 font-mono text-[10px] font-bold uppercase tracking-wider rounded-none px-3 shadow-none hover:bg-slate-950 hover:text-white hover:border-slate-950 transition-all gap-1.5"
            >
              <Link href={`/admin/customers/${row.original.id}`}>
                <Eye className="h-3.5 w-3.5 text-[#E10600]" />
                VIEW DETAILS
              </Link>
            </Button>
          </div>
        ),
      },
    ],
    [],
  );

  const table = useReactTable({
    data: customers,
    columns,
    getRowId: (row) => row.id,
    manualPagination: true,
    pageCount: totalPages,
    state: {
      sorting,
      pagination: {
        pageIndex: currentPage,
        pageSize: PAGE_SIZE,
      },
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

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
        <CyberHudLines code="USR // SECTOR.04" japaneseTag="顧客管理" hideBottomLeft />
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
                PERSONNEL // CUSTOMER REGISTRY
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className={`${audiowide.className} bg-[#FFE600] px-2.5 py-1 text-xs tracking-[0.2em] text-black leading-none`}>
                04
              </span>
              <h1 className="font-heading text-2xl sm:text-3xl font-black uppercase tracking-tight text-slate-950 flex items-center">
                CUSTOMERS <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
                <span className="normal-case text-xl sm:text-2xl font-bold text-slate-600">
                  顧客管理
                </span>
              </h1>
            </div>
            <p className="text-[11px] font-mono text-slate-500 uppercase tracking-[0.18em] mt-2">
              ACTIVE DIRECTORY // {totalCount} REGISTERED OPERATORS
            </p>
          </div>

          <div className="hidden md:flex items-center gap-4 pr-4">
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.24em] text-slate-400 uppercase">
                <span className="h-1.5 w-1.5 bg-[#E10600] animate-pulse" />
                <span>REGISTRY // SYNC</span>
              </div>
              <span className="font-mono text-[9px] tracking-[0.2em] text-slate-400/80 uppercase">
                PERSONNEL.LOG // 顧客記録
              </span>
            </div>
            <HankoStamp
              topChar="顧客"
              bottomChar="名簿"
              subLabel="USR.04"
              className="-rotate-3 bg-white/95"
            />
          </div>
        </div>
      </m.section>

      {/* Main Customers Table Card */}
      <m.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.08, ease: CYBER_EASE }}
      >
        <Card className="relative shadow-2xs border-slate-200/90 rounded-none overflow-hidden bg-white/95">
          <m.span
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.55, delay: 0.14, ease: CYBER_EASE }}
            style={{ originX: 0 }}
            className="absolute top-0 left-0 h-[3px] w-20 bg-[#E10600]"
          />

          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5 space-y-4 md:space-y-0 md:flex md:flex-row md:items-center md:justify-between">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span
                className={`${audiowide.className} bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}
              >
                DIR
              </span>
              <Users className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              ALL CUSTOMERS ({totalCount}) <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                登録ユーザー一覧
              </span>
            </CardTitle>

            <div className="relative w-full md:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="QUERY DIRECTORY // NAME OR EMAIL..."
                value={search}
                onChange={handleSearchChange}
                className="pl-10 pr-9 h-10 rounded-none border-slate-200 bg-white text-slate-900 font-mono text-xs focus-visible:ring-0 focus-visible:border-[#E10600] shadow-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-200/70 transition-colors"
                >
                  <X className="w-3.5 h-3.5 text-slate-500" />
                </button>
              )}
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {error && (
              <div className="m-4 p-3 bg-red-50 border border-red-200 font-mono text-xs font-bold uppercase tracking-wider text-[#E10600] rounded-none">
                SYS.ERR // {error}
              </div>
            )}

            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/80 border-b border-slate-200/80">
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id} className="hover:bg-transparent border-none">
                      {headerGroup.headers.map((header) => {
                        const canSort = header.column.getCanSort();
                        const isFirst = header.column.id === "name";
                        const isOrders = header.column.id === "orders_count";
                        const isAction = header.column.id === "action";
                        return (
                          <TableHead
                            key={header.id}
                            className={`font-mono font-bold text-[10px] uppercase tracking-[0.18em] text-slate-500 h-11 ${
                              isFirst ? "pl-5" : ""
                            } ${isOrders ? "text-center" : ""} ${
                              isAction ? "text-right pr-5" : ""
                            }`}
                          >
                            {header.isPlaceholder ? null : canSort ? (
                              <button
                                type="button"
                                onClick={header.column.getToggleSortingHandler()}
                                className="inline-flex items-center gap-1 hover:text-[#E10600] transition-colors uppercase"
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
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i} className="border-b border-slate-100">
                        <TableCell className="pl-5"><Skeleton className="h-4 w-28 rounded-none" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-40 rounded-none" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-24 rounded-none" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-10 mx-auto rounded-none" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-24 rounded-none" /></TableCell>
                        <TableCell className="pr-5"><Skeleton className="h-8 w-28 ml-auto rounded-none" /></TableCell>
                      </TableRow>
                    ))
                  ) : table.getRowModel().rows.length > 0 ? (
                    table.getRowModel().rows.map((row) => (
                      <TableRow
                        key={row.id}
                        className="border-b border-slate-100 hover:bg-slate-50/90 transition-colors group relative"
                      >
                        {row.getVisibleCells().map((cell) => {
                          const isFirst = cell.column.id === "name";
                          const isAction = cell.column.id === "action";
                          return (
                            <TableCell
                              key={cell.id}
                              className={`${isFirst ? "pl-5 relative" : ""} ${
                                isAction ? "text-right pr-5" : ""
                              }`}
                            >
                              {isFirst && (
                                <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#E10600] opacity-0 group-hover:opacity-100 transition-opacity" />
                              )}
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
                    <TableRow className="hover:bg-transparent border-none">
                      <TableCell
                        colSpan={table.getVisibleLeafColumns().length}
                        className="p-6 text-center text-slate-400"
                      >
                        <EmptyAccentCard
                          icon={<Users className="h-5 w-5" />}
                          title="No Customers Found"
                          japaneseTitle="顧客未検出"
                          japaneseSubtitle="該当する顧客データがありません"
                          description="No customers match your search criteria. Try adjusting your query."
                          kanjiWatermark="客"
                          embedded
                          compact
                        />
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between p-4 border-t border-slate-200/80 bg-slate-50/50">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  PAGE <span className="text-slate-950 font-black">{currentPage + 1}</span> /{" "}
                  <span className="text-slate-950 font-black">{totalPages}</span>
                </p>
                <div className="flex gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 0}
                    className="h-8 px-3 rounded-none border-slate-200 shadow-none font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 hover:bg-slate-950 hover:text-white transition-all disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5 mr-1" />
                    PREV
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages - 1}
                    className="h-8 px-3 rounded-none border-slate-200 shadow-none font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 hover:bg-slate-950 hover:text-white transition-all disabled:opacity-40"
                  >
                    NEXT
                    <ChevronRight className="h-3.5 w-3.5 ml-1" />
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