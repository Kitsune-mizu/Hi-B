"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";

interface ProductSearchProps {
  currentSearch?: string;
}

export function ProductSearch({ currentSearch = "" }: ProductSearchProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(currentSearch);
  const [, startTransition] = useTransition();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applySearch = (nextValue: string) => {
    const params = new URLSearchParams(searchParams.toString());
    const trimmed = nextValue.trim();

    if (trimmed) {
      params.set("search", trimmed);
    } else {
      params.delete("search");
    }
    params.delete("page");

    const queryString = params.toString();
    startTransition(() => {
      router.push(`/products${queryString ? `?${queryString}` : ""}`);
    });
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const handleChange = (nextValue: string) => {
    setValue(nextValue);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      applySearch(nextValue);
    }, 350);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    applySearch(value);
  };

  const handleClear = () => {
    setValue("");
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    applySearch("");
  };

  return (
    <div className="w-full">
      <div className="mb-1.5 flex items-center justify-center gap-1.5 select-none">
        <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
        <span className="font-mono text-[10px] font-bold tracking-[0.22em] text-slate-400 uppercase">
          SEARCH <span className="text-red-600">/</span> {"\u691C\u7D22"}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="relative w-full">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          type="search"
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          placeholder="Search products..."
          aria-label="Search products"
          className="h-10 w-full rounded-full border-slate-200/80 bg-white/90 pl-10 pr-14 text-sm text-slate-800 placeholder:text-slate-400 shadow-sm backdrop-blur-sm transition-colors focus-visible:border-slate-300 focus-visible:bg-white focus-visible:ring-1 focus-visible:ring-slate-300 [&::-webkit-search-cancel-button]:hidden"
        />
        {value ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 border-l border-slate-200/80 pl-2.5 text-[11px] font-bold tracking-widest text-slate-300 select-none"
          >
            {"\u691C\u7D22"}
          </span>
        )}
      </form>
    </div>
  );
}