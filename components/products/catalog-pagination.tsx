"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface CatalogPaginationProps {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  searchParams: Record<string, string | undefined>;
}

export function CatalogPagination({
  currentPage,
  totalPages,
  totalCount,
  pageSize,
  searchParams,
}: CatalogPaginationProps) {
  if (totalPages <= 1 || totalCount === 0) {
    return null;
  }

  const buildPageHref = (targetPage: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (key === "page") continue;
      if (typeof value === "string" && value.trim() !== "") {
        params.set(key, value);
      }
    }
    if (targetPage > 1) {
      params.set("page", String(targetPage));
    }
    const qs = params.toString();
    return `/products${qs ? `?${qs}` : ""}`;
  };

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalCount);

  const pageNumbers: number[] = [];
  const windowStart = Math.max(1, currentPage - 2);
  const windowEnd = Math.min(totalPages, currentPage + 2);
  for (let p = windowStart; p <= windowEnd; p += 1) {
    pageNumbers.push(p);
  }

  return (
    <nav
      aria-label="Catalog pagination"
      className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white/90 px-5 py-3.5 shadow-sm"
    >
      <p className="font-mono text-xs text-slate-500">
        SHOWING <span className="font-bold text-slate-900">{startItem}&ndash;{endItem}</span> OF{" "}
        <span className="font-bold text-slate-900">{totalCount}</span> ITEMS
      </p>

      <div className="flex items-center gap-1.5">
        {currentPage > 1 ? (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 rounded-full border-slate-200 px-3 font-mono text-xs font-bold uppercase"
          >
            <Link href={buildPageHref(currentPage - 1)}>
              <ChevronLeft className="h-3.5 w-3.5 mr-1" />
              Prev
            </Link>
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            disabled
            className="h-8 rounded-full border-slate-200 px-3 font-mono text-xs font-bold uppercase opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5 mr-1" />
            Prev
          </Button>
        )}

        {pageNumbers.map((pageNum) => (
          <Button
            key={pageNum}
            asChild={pageNum !== currentPage}
            variant={pageNum === currentPage ? "default" : "outline"}
            size="sm"
            className={cn(
              "h-8 w-8 rounded-full p-0 font-mono text-xs font-bold",
              pageNum === currentPage
                ? "bg-slate-950 text-white hover:bg-slate-900"
                : "border-slate-200 text-slate-700 hover:border-[#E10600] hover:text-[#E10600]",
            )}
          >
            {pageNum === currentPage ? (
              <span aria-current="page">{pageNum}</span>
            ) : (
              <Link href={buildPageHref(pageNum)}>{pageNum}</Link>
            )}
          </Button>
        ))}

        {currentPage < totalPages ? (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 rounded-full border-slate-200 px-3 font-mono text-xs font-bold uppercase"
          >
            <Link href={buildPageHref(currentPage + 1)}>
              Next
              <ChevronRight className="h-3.5 w-3.5 ml-1" />
            </Link>
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            disabled
            className="h-8 rounded-full border-slate-200 px-3 font-mono text-xs font-bold uppercase opacity-40"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5 ml-1" />
          </Button>
        )}
      </div>
    </nav>
  );
}
