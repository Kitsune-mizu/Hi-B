"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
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
import { Users, Search, ChevronLeft, ChevronRight, Eye } from "lucide-react";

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
    []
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

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-7xl mx-auto select-none">
      {/* Header */}
      <div>
        {/* PEMBARUAN: Judul utama disesuaikan menggunakan format | TEXT UPPERCASE / text jepang */}
        <h1 className="font-heading text-3xl font-bold flex items-center uppercase tracking-tight text-slate-900 leading-none">
          <span className="text-red-600 mr-2 select-none normal-case">|</span>
          CUSTOMERS <span className="text-red-600 mx-2 font-bold normal-case">/</span> <span className="normal-case text-2xl font-bold text-slate-700">顧客管理</span>
        </h1>
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider pl-4 mt-2">
          Manage and analyze registered customer profiles
        </p>
      </div>

      {/* Konten Utama Tabel & Pencarian Terpadu */}
      {/* PEMBARUAN: Ditambahkan border-slate-200/60 & kontainer rounded-2xl */}
      <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3 space-y-4 md:space-y-0 md:flex md:flex-row md:items-center md:justify-between">
          {/* PEMBARUAN: CardTitle disesuaikan format TEXT UPPERCASE / text jepang */}
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <Users className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> ALL CUSTOMERS ({totalCount}) <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">登録ユーザー一覧</span>
          </CardTitle>
          
          {/* Search Input terintegrasi di dalam Header Card */}
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="Search by name or email..."
              value={search}
              onChange={handleSearchChange}
              className="pl-10 h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-xs font-medium focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
            />
          </div>
        </CardHeader>
        
        <CardContent className="p-0">
          {error && (
            <div className="m-4 p-3 bg-red-50 border border-red-100 text-xs font-semibold text-red-600 rounded-xl">
              {error}
            </div>
          )}

          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/60 border-b border-slate-100">
                <TableRow className="hover:bg-transparent border-none">
                  <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11">Name</TableHead>
                  <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11">Email</TableHead>
                  <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11">Phone</TableHead>
                  <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11 text-center">Orders Placed</TableHead>
                  <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11">Joined Date</TableHead>
                  <TableHead className="text-right font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11 pr-6">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i} className="border-b border-slate-50">
                      <TableCell><Skeleton className="h-4 w-28 rounded" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-40 rounded" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-24 rounded" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-8 mx-auto rounded" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-24 rounded" /></TableCell>
                      <TableCell className="pr-6"><Skeleton className="h-8 w-24 ml-auto rounded-xl" /></TableCell>
                    </TableRow>
                  ))
                ) : customers.length > 0 ? (
                  customers.map((customer) => (
                    <TableRow key={customer.id} className="border-b border-slate-50 hover:bg-slate-50/40 transition-colors">
                      <TableCell className="font-bold text-sm text-slate-800">
                        {customer.name || <span className="text-slate-300 font-medium italic">No Name</span>}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-slate-600">
                        {customer.email || "—"}
                      </TableCell>
                      <TableCell className="text-xs font-semibold font-mono text-slate-500">
                        {customer.phone || <span className="text-slate-200 font-sans font-medium">—</span>}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge 
                          className="bg-slate-50 text-slate-700 border-slate-200/60 font-mono text-xs font-bold rounded px-2 shadow-none"
                          variant="outline"
                        >
                          {customer.orders?.[0]?.count || 0}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
                        {new Date(customer.created_at).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </TableCell>
                      <TableCell className="text-right pr-6">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          asChild
                          className="h-8 border-slate-200 text-[10px] font-bold uppercase tracking-wider rounded-xl px-3 shadow-none hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-all gap-1.5"
                        >
                          <Link href={`/admin/customers/${customer.id}`}>
                            <Eye className="h-3.5 w-3.5" />
                            View Details
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center py-12 text-xs font-bold uppercase tracking-wider text-slate-400 bg-slate-50/10"
                    >
                      <div className="max-w-md mx-auto py-4">
                        <EmptyAccentCard
                          icon={<Users className="h-5 w-5" />}
                          title="No Customers Found"
                          japaneseTitle="顧客未検出"
                          japaneseSubtitle="該当する顧客データがありません"
                          description="No customers match your search criteria. Try adjusting your query."
                          kanjiWatermark="客"
                          compact
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination Container */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between p-4 border-t border-slate-100 bg-slate-50/30">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Showing page <span className="text-slate-900 font-black font-mono">{currentPage + 1}</span> of <span className="text-slate-900 font-black font-mono">{totalPages}</span>
              </p>
              <div className="flex gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 0}
                  className="h-8 px-2.5 rounded-xl border-slate-200 shadow-none text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:bg-white transition-all disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages - 1}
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
