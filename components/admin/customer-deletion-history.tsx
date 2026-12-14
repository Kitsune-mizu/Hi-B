"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { m } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  History,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";

const CYBER_EASE = [0.22, 1, 0.36, 1] as const;
const PAGE_SIZE = 20;

interface CustomerDeletionRecord {
  id: string;
  deleted_user_id: string | null;
  email: string;
  status: "pending" | "completed" | "failed";
  initiated_by: "customer_self_service";
  requested_at: string;
  deleted_at: string | null;
}

interface DeletionHistoryResponse {
  history: CustomerDeletionRecord[];
  total: number;
  limit: number;
  offset: number;
}

function formatDate(value: string | null): string {
  if (!value) return "\u2014";
  return new Date(value).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStatusClass(status: CustomerDeletionRecord["status"]): string {
  if (status === "completed") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (status === "pending") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  return "border-red-200 bg-red-50 text-red-700";
}

export function CustomerDeletionHistory() {
  const [history, setHistory] = useState<CustomerDeletionRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const fetchHistory = useCallback(
    async (searchTerm: string = "", page: number = 0) => {
      try {
        setIsLoading(true);
        const params = new URLSearchParams({
          search: searchTerm,
          limit: PAGE_SIZE.toString(),
          offset: (page * PAGE_SIZE).toString(),
        });
        const response = await fetch(
          `/api/admin/customers/deletion-history?${params}`,
          { cache: "no-store" },
        );
        if (!response.ok) {
          throw new Error("Failed to fetch customer deletion history");
        }
        const data = (await response.json()) as DeletionHistoryResponse;
        setHistory(data.history);
        setTotalCount(data.total);
        setError(null);
      } catch (fetchError) {
        setError(
          fetchError instanceof Error
            ? fetchError.message
            : "Failed to fetch customer deletion history",
        );
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCurrentPage(0);
      void fetchHistory(search, 0);
    }, search ? 400 : 0);

    return () => window.clearTimeout(timer);
  }, [fetchHistory, search]);

  const totalPages = useMemo(
    () => Math.ceil(totalCount / PAGE_SIZE),
    [totalCount],
  );

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    void fetchHistory(search, newPage);
  };

  return (
    <m.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.12, ease: CYBER_EASE }}
      aria-labelledby="customer-deletion-history-title"
      className="space-y-4"
    >
      <Card className="relative overflow-hidden rounded-[8px] border-slate-200/90 bg-white/95 shadow-2xs">
        <m.span
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.55, delay: 0.18, ease: CYBER_EASE }}
          style={{ originX: 0 }}
          className="absolute left-0 top-0 h-[3px] w-20 bg-[#E10600]"
        />

        <CardHeader className="border-b border-slate-200/80 bg-slate-50/70 px-5 pb-3 pt-4 md:flex md:flex-row md:items-center md:justify-between">
          <CardTitle
            id="customer-deletion-history-title"
            className="flex items-center text-xs font-black uppercase tracking-wider text-slate-950"
          >
            <ShieldAlert className="mr-2 h-4 w-4 shrink-0 text-[#E10600]" />
            CUSTOMER DELETION HISTORY
            <span className="mx-2 font-bold normal-case text-[#E10600]">/</span>
            <span className="normal-case font-bold text-slate-500">
              顧客削除履歴
            </span>
          </CardTitle>

          <div className="relative mt-4 w-full md:mt-0 md:w-80">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="SEARCH DELETED EMAIL..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-10 rounded-[8px] border-slate-200 bg-white pl-10 pr-9 font-mono text-xs text-slate-900 shadow-none focus-visible:border-[#E10600] focus-visible:ring-0"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear deletion history search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 transition-colors hover:bg-slate-200/70"
              >
                <X className="h-3.5 w-3.5 text-slate-500" />
              </button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {error && (
            <div className="m-4 rounded-[8px] border border-red-200 bg-red-50 p-3 font-mono text-xs font-bold uppercase tracking-wider text-[#E10600]">
              SYS.ERR // {error}
            </div>
          )}

          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="border-b border-slate-200/80 bg-slate-50/80">
                <TableRow className="border-none hover:bg-transparent">
                  {[
                    "Email",
                    "Account ID",
                    "Requested At",
                    "Deleted At",
                    "Status",
                    "Source",
                  ].map((heading) => (
                    <TableHead
                      key={heading}
                      className="h-11 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500"
                    >
                      {heading}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 4 }).map((_, index) => (
                    <TableRow key={index} className="border-b border-slate-100">
                      {Array.from({ length: 6 }).map((__, cellIndex) => (
                        <TableCell key={cellIndex}>
                          <Skeleton className="h-4 w-24 rounded-[6px]" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : history.length > 0 ? (
                  history.map((record) => (
                    <TableRow
                      key={record.id}
                      className="border-b border-slate-100 transition-colors hover:bg-slate-50/90"
                    >
                      <TableCell className="font-mono text-xs font-medium text-slate-700">
                        {record.email}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-500">
                        {record.deleted_user_id || "\u2014"}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-500">
                        {formatDate(record.requested_at)}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-500">
                        {formatDate(record.deleted_at)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`rounded-[4px] px-2 py-0.5 font-mono text-[10px] font-black uppercase shadow-none ${getStatusClass(record.status)}`}
                        >
                          {record.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Customer Self-Service
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow className="border-none hover:bg-transparent">
                    <TableCell colSpan={6} className="p-6 text-center">
                      <EmptyAccentCard
                        icon={<History className="h-5 w-5" />}
                        title="No Deletion History"
                        japaneseTitle="削除履歴未検出"
                        japaneseSubtitle="該当する削除記録がありません"
                        description="No customer account deletion records match your search."
                        kanjiWatermark="削"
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
            <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50/50 p-4">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                PAGE <span className="font-black text-slate-950">{currentPage + 1}</span>{" "}
                / <span className="font-black text-slate-950">{totalPages}</span>
              </p>
              <div className="flex gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 0}
                  className="h-8 rounded-full border-slate-200 px-3 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 shadow-none hover:bg-slate-950 hover:text-white disabled:opacity-40"
                >
                  <ChevronLeft className="mr-1 h-3.5 w-3.5" />
                  PREV
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages - 1}
                  className="h-8 rounded-full border-slate-200 px-3 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600 shadow-none hover:bg-slate-950 hover:text-white disabled:opacity-40"
                >
                  NEXT
                  <ChevronRight className="ml-1 h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </m.section>
  );
}
