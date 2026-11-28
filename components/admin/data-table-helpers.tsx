"use client";

import type { ColumnDef } from "@tanstack/react-table";

export function createSelectionColumn<TData>(): ColumnDef<TData> {
  return {
    id: "select",
    enableSorting: false,
    header: ({ table }) => (
      <input
        type="checkbox"
        aria-label="Pilih semua baris"
        checked={table.getIsAllPageRowsSelected()}
        onChange={table.getToggleAllPageRowsSelectedHandler()}
        className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
      />
    ),
    cell: ({ row }) => (
      <input
        type="checkbox"
        aria-label="Pilih baris"
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        onChange={row.getToggleSelectedHandler()}
        className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
      />
    ),
  };
}

interface StatusPillOption {
  label: string;
  value: string;
  count?: number;
}

interface StatusFilterPillsProps {
  options: StatusPillOption[];
  value: string;
  onChange: (value: string) => void;
}

export function StatusFilterPills({
  options,
  value,
  onChange,
}: StatusFilterPillsProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors ${
              active
                ? "border-red-600 bg-red-600 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
            }`}
          >
            <span>{opt.label}</span>
            {typeof opt.count === "number" && (
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                  active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
