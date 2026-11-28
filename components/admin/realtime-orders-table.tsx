"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";
import { ArrowUpDown, ChevronLeft, ChevronRight, ShoppingBag, Printer, Trash2, X } from "lucide-react";
import { useRealtimeOrders } from "@/lib/hooks/use-realtime";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { formatPrice } from "@/lib/format";
import { toast } from "sonner";

const statusColors: Record<string, string> = {
  pending: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20",
  processing: "bg-orange-500/10 text-orange-600 border-orange-500/20",
  confirmed: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  preparing: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  shipped: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20",
  delivered: "bg-green-500/10 text-green-600 border-green-500/20",
  cancelled: "bg-red-500/10 text-red-600 border-red-500/20",
  canceled_request: "bg-slate-500/10 text-slate-700 border-slate-500/20",
};

const statusJapanese: Record<string, string> = {
  pending: "\u4fdd\u7559\u4e2d",
  processing: "\u51e6\u7406\u4e2d",
  confirmed: "\u78ba\u8a8d\u6e08",
  preparing: "\u3054\u6e96\u5099\u4e2d",
  shipped: "\u767a\u9001\u6e08\u307f",
  delivered: "\u914d\u9054\u5b8c\u4e86",
  cancelled: "\u30ad\u30e3\u30f3\u30bb\u30eb",
  canceled_request: "\u30ad\u30e3\u30f3\u30bb\u30eb\u8981\u6c42",
};

const cancelShortcuts = [
  "Item out of stock.",
  "Payment issue detected.",
  "Unable to fulfill order.",
  "Cancelled by admin.",
];

const rejectShortcuts = [
  "Order already processed.",
  "Order already shipped.",
  "Cancellation window expired.",
  "Cancellation rejected by admin.",
];

const getCancelReasonText = (cancelReason: string | null) => {
  if (!cancelReason) return "";

  try {
    const parsed = JSON.parse(cancelReason);

    if (typeof parsed === "object" && parsed !== null) {
      return (
        parsed.reason ||
        parsed.user_reason ||
        parsed.admin_reason ||
        ""
      ).toString();
    }
  } catch {
    return cancelReason;
  }

  return cancelReason;
};

export function RealtimeOrdersTable() {
  const { orders, isLoading } = useRealtimeOrders();
  const searchParams = useSearchParams();

  const searchParam = searchParams.get("search");

  const [query, setQuery] = useState(() => searchParam ?? "");
  const [manualFilterView, setManualFilterView] =
    useState<"all" | "archive">("all");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const matchedSearchOrder = useMemo(() => {
    if (!searchParam || query !== searchParam) return null;

    return (
      orders.find((order: any) =>
        [order.id, order.order_number].some((value) =>
          String(value || "").toLowerCase().includes(searchParam.toLowerCase()),
        ),
      ) ?? null
    );
  }, [searchParam, query, orders]);

  const filterView = matchedSearchOrder
    ? ["delivered", "cancelled"].includes(matchedSearchOrder.status)
      ? "archive"
      : "all"
    : manualFilterView;

  const [updating, setUpdating] = useState<string | null>(null);
  const [processing, setProcessing] = useState<string | null>(null);

  const [activeOrder, setActiveOrder] = useState<any>(null);
  const [detailOrder, setDetailOrder] = useState<any>(null);
  const [detailOrderItems, setDetailOrderItems] = useState<any[]>([]);

  const [activeDialog, setActiveDialog] = useState<
    "approve_request" | "reject_request" | "manual_cancel" | null
  >(null);

  const [dialogReason, setDialogReason] = useState("");
  const [dialogShortcut, setDialogShortcut] = useState("");

  const filteredOrders = useMemo(() => {
    let result = [...orders];
    const lower = query.trim().toLowerCase();

    if (filterView === "archive") {
      result = result.filter((order: any) =>
        ["delivered", "cancelled"].includes(order.status),
      );
    } else {
      result = result.filter(
        (order: any) => !["delivered", "cancelled"].includes(order.status),
      );
    }

    if (!lower) {
      return result;
    }

    return result.filter((order: any) => {
      const values = [
        order.id,
        order.order_number,
        order.status,
        getCancelReasonText(order.cancel_reason),
      ];

      return values.some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(lower),
      );
    });
  }, [orders, query, filterView]);

  const patchOrder = async (
    orderId: string,
    payload: Record<string, unknown>,
    successMessage: string,
  ) => {
    try {
      setUpdating(orderId);

      const response = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || "Failed to update order status");
      }

      toast.success(successMessage);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Error updating order",
      );
    } finally {
      setUpdating(null);
      setProcessing(null);
      setDialogReason("");
      setDialogShortcut("");
      setActiveOrder(null);
      setActiveDialog(null);
    }
  };

  const openManualCancelDialog = (order: any) => {
    setActiveOrder(order);
    setActiveDialog("manual_cancel");
    setDialogShortcut("");
    setDialogReason("Cancelled by admin.");
  };

  const handleStatusChange = async (order: any, newStatus: string) => {
    if (newStatus === order.status) return;

    if (order.status === "canceled_request") {
      toast.error("Cancel request must be reviewed by admin.");
      return;
    }

    if (newStatus === "cancelled") {
      openManualCancelDialog(order);
      return;
    }

    await patchOrder(order.id, { status: newStatus }, "Order status updated");
  };

  const openApproveDialog = (order: any) => {
    setActiveOrder(order);
    setActiveDialog("approve_request");
    setDialogShortcut("");
    setDialogReason("");
  };

  const openRejectDialog = (order: any) => {
    setActiveOrder(order);
    setActiveDialog("reject_request");
    setDialogShortcut("");
    setDialogReason("Cancellation rejected by admin.");
  };

  const confirmDialog = async () => {
    if (!activeOrder || !activeDialog) return;

    setProcessing(activeOrder.id);

    if (
      activeDialog === "approve_request" ||
      activeDialog === "manual_cancel"
    ) {
      await patchOrder(
        activeOrder.id,
        {
          status: "cancelled",
          cancel_reason: dialogReason || "Cancelled by admin.",
        },
        activeDialog === "approve_request"
          ? "Cancellation request approved"
          : "Order cancelled",
      );
      return;
    }

    let originalStatus = "processing";
    try {
      if (activeOrder.cancel_reason) {
        const parsed = JSON.parse(activeOrder.cancel_reason);
        if (parsed?.from) {
          originalStatus = parsed.from;
        }
      }
    } catch {}

    await patchOrder(
      activeOrder.id,
      {
        restore_status: originalStatus,
        reject_reason: dialogReason || "Cancellation rejected by admin.",
      },
      "Cancellation request rejected",
    );
  };

  const openDetailModal = async (order: any) => {
    setDetailOrder(order);
    try {
      const response = await fetch(`/api/orders/${order.id}/details`);
      if (response.ok) {
        const data = await response.json();
        setDetailOrderItems(data.items || []);
      }
    } catch (error) {
      console.error("Failed to fetch order details:", error);
      setDetailOrderItems([]);
    }
  };

  const handlePrint = () => {
    if (!detailOrder) return;
    window.print();
  };

  const columns = useMemo<ColumnDef<any>[]>(() => {
    const baseCols: ColumnDef<any>[] = [
      {
        accessorKey: "order_number",
        header: "Order ID",
        cell: ({ row }) => {
          const order = row.original;
          return (
            <div>
              <div className="font-bold text-sm text-slate-800 leading-none">
                {order.order_number || "N/A"}
              </div>
              <div className="font-mono text-[10px] font-medium text-slate-400 mt-1 leading-none">
                #{order.id.slice(0, 8).toUpperCase()}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "created_at",
        header: "Date",
        cell: ({ row }) => (
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
            {new Date(row.original.created_at).toLocaleDateString(undefined, {
              year: "numeric",
              month: "short",
              day: "numeric",
            })}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const order = row.original;
          return (
            <Badge
              className={`text-[9px] font-black uppercase tracking-wider rounded px-1.5 py-0.5 border shadow-none select-none inline-flex items-center ${
                statusColors[order.status] || ""
              }`}
              variant="outline"
            >
              <span>{order.status.replace("_", " ")}</span>
              <span className="ml-1.5 opacity-60 font-medium normal-case border-l pl-1.5 border-current">
                {statusJapanese[order.status]}
              </span>
            </Badge>
          );
        },
      },
      {
        accessorKey: "total_price",
        header: "Total",
        cell: ({ row }) => (
          <span className="text-xs font-bold text-slate-800 font-mono">
            {formatPrice(row.original.total_price)}
          </span>
        ),
      },
      {
        accessorKey: "notes",
        enableSorting: false,
        header: "Notes",
        cell: ({ row }) => (
          <span className="max-w-[200px] truncate block text-xs font-medium text-slate-400">
            {row.original.notes || <span className="text-slate-200">{"\u2014"}</span>}
          </span>
        ),
      },
      {
        id: "action",
        enableSorting: false,
        header: () => <span className="block text-right">Action</span>,
        cell: ({ row }) => {
          const order = row.original;
          if (filterView === "archive") {
            return (
              <div className="text-right">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openDetailModal(order)}
                  className="border-slate-200 text-[10px] font-bold uppercase tracking-wider h-8 rounded-xl px-3 shadow-none hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-all inline-flex items-center"
                >
                  View Details
                </Button>
              </div>
            );
          }

          if (order.status === "canceled_request") {
            return (
              <div className="flex items-center justify-end gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => openDetailModal(order)}
                  className="bg-slate-100 text-slate-700 hover:bg-slate-200 text-[10px] font-bold uppercase tracking-wider h-7 rounded-lg px-2.5 shadow-none transition-all inline-flex items-center"
                >
                  Review
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openRejectDialog(order)}
                  disabled={processing === order.id}
                  className="border-slate-200 text-slate-500 text-[10px] font-bold uppercase tracking-wider h-7 rounded-lg px-2.5 shadow-none hover:bg-slate-50 transition-all inline-flex items-center"
                >
                  Reject
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => openApproveDialog(order)}
                  disabled={processing === order.id}
                  className="bg-red-600 text-white hover:bg-red-700 text-[10px] font-bold uppercase tracking-wider h-7 rounded-lg px-2.5 shadow-sm transition-all inline-flex items-center"
                >
                  Approve
                </Button>
              </div>
            );
          }

          return (
            <div className="flex items-center justify-end gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => openDetailModal(order)}
                className="text-[10px] font-bold uppercase tracking-wider h-8 rounded-xl px-3 text-blue-600 hover:text-blue-700 hover:bg-blue-50/60 transition-all inline-flex items-center"
              >
                Details
              </Button>
              <Select
                value={order.status}
                onValueChange={(newStatus) => handleStatusChange(order, newStatus)}
                disabled={
                  updating === order.id ||
                  ["delivered", "cancelled", "canceled_request"].includes(order.status)
                }
              >
                <SelectTrigger className="w-32 h-8 text-[11px] font-bold uppercase tracking-wider rounded-xl border-slate-200 text-slate-700 focus:ring-1 focus:ring-slate-400 shadow-none inline-flex items-center justify-between">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200 shadow-lg">
                  <SelectItem value="pending" className="text-xs rounded-lg font-medium text-slate-700 cursor-pointer">Pending</SelectItem>
                  <SelectItem value="processing" className="text-xs rounded-lg font-medium text-slate-700 cursor-pointer">Processing</SelectItem>
                  <SelectItem value="confirmed" className="text-xs rounded-lg font-medium text-slate-700 cursor-pointer">Confirmed</SelectItem>
                  <SelectItem value="preparing" className="text-xs rounded-lg font-medium text-slate-700 cursor-pointer">Preparing</SelectItem>
                  <SelectItem value="shipped" className="text-xs rounded-lg font-medium text-slate-700 cursor-pointer">Shipped</SelectItem>
                  <SelectItem value="delivered" className="text-xs rounded-lg font-medium text-slate-700 cursor-pointer">Delivered</SelectItem>
                  <SelectItem value="cancelled" className="text-xs rounded-lg font-bold text-red-600 focus:text-red-600 focus:bg-red-50 cursor-pointer">
                    Cancel Order
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          );
        },
      },
    ];

    if (filterView === "archive") {
      return [
        {
          id: "select",
          enableSorting: false,
          header: ({ table }) => (
            <Checkbox
              checked={
                table.getIsAllPageRowsSelected() &&
                table.getRowModel().rows.length > 0
              }
              onCheckedChange={(checked) =>
                table.toggleAllPageRowsSelected(!!checked)
              }
              className="rounded-md border-slate-300 data-[state=checked]:bg-slate-900 data-[state=checked]:border-slate-900"
            />
          ),
          cell: ({ row }) => (
            <div className="flex items-center justify-center">
              <Checkbox
                checked={row.getIsSelected()}
                onCheckedChange={(checked) => row.toggleSelected(!!checked)}
                className="rounded-md border-slate-300 data-[state=checked]:bg-slate-900 data-[state=checked]:border-slate-900"
              />
            </div>
          ),
        },
        ...baseCols,
      ];
    }

    return baseCols;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterView, updating, processing]);

  const table = useReactTable({
    data: filteredOrders,
    columns,
    getRowId: (row) => row.id,
    enableRowSelection: filterView === "archive",
    state: {
      sorting,
      rowSelection,
    },
    initialState: {
      pagination: { pageSize: 15 },
    },
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const selectedIds = Object.keys(rowSelection).filter((k) => rowSelection[k]);

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) {
      toast.error("Select orders to delete");
      return;
    }

    const confirmed = window.confirm(
      `Delete ${selectedIds.length} order(s) permanently?`,
    );

    if (!confirmed) return;

    try {
      for (const orderId of selectedIds) {
        await fetch(`/api/admin/orders/${orderId}`, {
          method: "DELETE",
        });
      }
      toast.success(`${selectedIds.length} order(s) deleted`);
      setRowSelection({});
    } catch {
      toast.error("Failed to delete orders");
    }
  };

  const pageCount = table.getPageCount();
  const pageIndex = table.getState().pagination.pageIndex;

  return (
    <Card className="shadow-sm border-slate-200/60 rounded-2xl bg-white overflow-hidden select-none">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 bg-slate-50/50 pb-3">
        <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
          {filterView === "archive" ? (
            <>ARCHIVED ORDERS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">{"\u30a2\u30fc\u30ab\u30a4\u30d6\u6ce8\u6587"}</span></>
          ) : (
            <>LIVE ORDERS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">{"\u30e9\u30a4\u30d6\u6ce8\u6587\u72b6\u6cc1"}</span></>
          )}
        </CardTitle>
        <div className="flex gap-2 items-center">
          {filterView === "archive" && selectedIds.length > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={handleBulkDelete}
              className="text-[10px] font-bold uppercase tracking-wider h-8 rounded-xl px-3 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5 mr-1" />
              Delete {selectedIds.length}
            </Button>
          )}
          <div className="bg-slate-100 rounded-xl p-0.5 flex border border-slate-200/40">
            <Button
              variant={filterView === "all" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => {
                setManualFilterView("all");
                setRowSelection({});
              }}
              disabled={!!query}
              className={`text-[10px] font-black uppercase tracking-wider h-7 px-3 rounded-lg transition-all ${
                filterView === "all" ? "bg-white text-slate-900 shadow-sm" : "text-slate-400 hover:text-slate-800"
              }`}
            >
              Active
            </Button>
            <Button
              variant={filterView === "archive" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => {
                setManualFilterView("archive");
                setRowSelection({});
              }}
              disabled={!!query}
              className={`text-[10px] font-black uppercase tracking-wider h-7 px-3 rounded-lg transition-all ${
                filterView === "archive" ? "bg-white text-slate-900 shadow-sm" : "text-slate-400 hover:text-slate-800"
              }`}
            >
              Archive
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="p-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-white">
          <Input
            placeholder="Search order ID, number, status..."
            value={query}
            onChange={(event) => {
              if (matchedSearchOrder) {
                setManualFilterView(
                  ["delivered", "cancelled"].includes(matchedSearchOrder.status)
                    ? "archive"
                    : "all",
                );
              }
              setQuery(event.target.value);
            }}
            className="max-w-md h-10 text-xs font-medium bg-white border-slate-200 focus-visible:ring-1 focus-visible:ring-slate-400 rounded-xl shadow-none"
          />

          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50 border border-slate-100 px-3 py-1.5 rounded-lg select-none">
            Showing {filteredOrders.length} of {orders.length} orders
          </p>
        </div>

        <div className="overflow-x-auto border-t border-slate-100">
          <Table>
            <TableHeader className="bg-slate-50/60 border-b border-slate-100">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="hover:bg-transparent border-none">
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const isSelect = header.column.id === "select";
                    const isAction = header.column.id === "action";
                    return (
                      <TableHead
                        key={header.id}
                        className={`font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11 align-middle ${
                          isSelect ? "w-12 text-center" : ""
                        } ${isAction ? "text-right pr-5" : ""}`}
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
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i} className="border-b border-slate-50">
                    {filterView === "archive" && (
                      <TableCell className="text-center align-middle h-16">
                        <Skeleton className="h-4 w-4 rounded mx-auto" />
                      </TableCell>
                    )}
                    <TableCell className="align-middle h-16">
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-24 rounded" />
                        <Skeleton className="h-3 w-16 rounded" />
                      </div>
                    </TableCell>
                    <TableCell className="align-middle h-16"><Skeleton className="h-4 w-20 rounded" /></TableCell>
                    <TableCell className="align-middle h-16"><Skeleton className="h-5 w-28 rounded" /></TableCell>
                    <TableCell className="align-middle h-16"><Skeleton className="h-4 w-16 rounded" /></TableCell>
                    <TableCell className="align-middle h-16"><Skeleton className="h-4 w-24 rounded" /></TableCell>
                    <TableCell className="text-right pr-5 align-middle h-16"><Skeleton className="h-7 w-20 ml-auto rounded-xl" /></TableCell>
                  </TableRow>
                ))
              ) : table.getRowModel().rows.length > 0 ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id} className="border-b border-slate-50 hover:bg-slate-50/40 transition-colors">
                    {row.getVisibleCells().map((cell) => {
                      const isSelect = cell.column.id === "select";
                      const isAction = cell.column.id === "action";
                      return (
                        <TableCell
                          key={cell.id}
                          className={`align-middle h-16 ${isSelect ? "text-center" : ""} ${
                            isAction ? "text-right pr-5" : ""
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
                    className="py-10 text-center bg-slate-50/10 align-middle"
                  >
                    <div className="max-w-md mx-auto">
                      <EmptyAccentCard
                        icon={<ShoppingBag className="h-5 w-5" />}
                        title="No Orders Found"
                        japaneseTitle={"\u6ce8\u6587\u30c7\u30fc\u30bf\u306a\u3057"}
                        japaneseSubtitle={"\u8a72\u5f53\u3059\u308b\u6ce8\u6587\u304c\u898b\u3064\u304b\u308a\u307e\u305b\u3093"}
                        description="There are no orders matching the current view or filter."
                        kanjiWatermark={"\u6ce8"}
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

        {/* Modal Dialogs for Actions */}
        <AlertDialog
          open={!!activeDialog}
          onOpenChange={(isOpen) => {
            if (!isOpen) {
              setActiveDialog(null);
              setActiveOrder(null);
              setDialogReason("");
              setDialogShortcut("");
            }
          }}
        >
          <AlertDialogContent className="max-w-md w-full bg-white rounded-2xl border border-slate-200/60 shadow-lg p-6">
            {activeDialog === "approve_request" && (
              <>
                <AlertDialogHeader>
                  <AlertDialogTitle className="text-base font-black text-slate-900 tracking-tight flex items-center uppercase">
                    APPROVE CANCEL REQUEST <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">{"\u30ad\u30e3\u30f3\u30bb\u30eb\u627f\u8a8d"}</span>
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-slate-400 text-xs font-medium">Review customer cancellation request parameters</AlertDialogDescription>
                </AlertDialogHeader>
                <div className="space-y-4 py-2">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-400 uppercase tracking-wider">Order No:</span>
                      <span className="font-mono text-slate-800">{activeOrder?.order_number || activeOrder?.id.slice(0, 8).toUpperCase()}</span>
                    </div>
                    <div className="flex justify-between text-xs font-semibold border-t border-slate-100 pt-2">
                      <span className="text-slate-400 uppercase tracking-wider">Customer Reason:</span>
                      <span className="font-medium text-right max-w-[200px] text-red-600 normal-case">
                        {getCancelReasonText(activeOrder?.cancel_reason) || "\u2014"}
                      </span>
                    </div>
                  </div>
                </div>
                <AlertDialogFooter className="gap-2.5 pt-2">
                  <AlertDialogCancel className="border-slate-200 text-slate-500 hover:bg-slate-50 h-9 rounded-xl text-xs font-bold uppercase tracking-wider shadow-none">Go Back</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={confirmDialog}
                    className="bg-red-600 text-white hover:bg-red-700 h-9 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm"
                  >
                    Approve Cancellation
                  </AlertDialogAction>
                </AlertDialogFooter>
              </>
            )}

            {activeDialog === "reject_request" && (
              <>
                <AlertDialogHeader>
                  <AlertDialogTitle className="text-base font-black text-slate-900 tracking-tight flex items-center uppercase">
                    REJECT CANCEL REQUEST <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">{"\u30ad\u30e3\u30f3\u30bb\u30eb\u62d2\u5426"}</span>
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-slate-400 text-xs font-medium">Provide a reason for rejecting the cancellation</AlertDialogDescription>
                </AlertDialogHeader>
                <div className="space-y-3 py-2">
                  <div className="grid gap-2">
                    {rejectShortcuts.map((shortcut) => (
                      <Button
                        key={shortcut}
                        variant={dialogShortcut === shortcut ? "default" : "outline"}
                        size="sm"
                        onClick={() => {
                          setDialogShortcut(shortcut);
                          setDialogReason(shortcut);
                        }}
                        className={`text-xs justify-start h-auto py-2.5 px-3.5 rounded-xl transition-all border ${
                          dialogShortcut === shortcut
                            ? "bg-slate-950 text-white border-slate-950"
                            : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {shortcut}
                      </Button>
                    ))}
                  </div>
                </div>
                <AlertDialogFooter className="gap-2.5 pt-2">
                  <AlertDialogCancel className="border-slate-200 text-slate-500 hover:bg-slate-50 h-9 rounded-xl text-xs font-bold uppercase tracking-wider shadow-none">Back</AlertDialogCancel>
                  <AlertDialogAction onClick={confirmDialog} className="bg-slate-950 text-white hover:bg-slate-800 h-9 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm">Confirm Rejection</AlertDialogAction>
                </AlertDialogFooter>
              </>
            )}

            {activeDialog === "manual_cancel" && (
              <>
                <AlertDialogHeader>
                  <AlertDialogTitle className="text-base font-black text-slate-900 tracking-tight flex items-center uppercase">
                    CANCEL ORDER MANUALLY <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">{"\u6ce8\u6587\u5f37\u5236\u53d6\u6d88"}</span>
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-slate-400 text-xs font-medium">Select a reason to cancel this order as an admin.</AlertDialogDescription>
                </AlertDialogHeader>
                <div className="space-y-3 py-2">
                  <div className="grid gap-2">
                    {cancelShortcuts.map((shortcut) => (
                      <Button
                        key={shortcut}
                        variant={dialogShortcut === shortcut ? "secondary" : "outline"}
                        size="sm"
                        onClick={() => {
                          setDialogShortcut(shortcut);
                          setDialogReason(shortcut);
                        }}
                        className={`text-xs justify-start h-auto py-2.5 px-3.5 rounded-xl transition-all border ${
                          dialogShortcut === shortcut
                            ? "bg-slate-100 text-slate-900 border-slate-200 font-bold"
                            : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {shortcut}
                      </Button>
                    ))}
                  </div>
                </div>
                <AlertDialogFooter className="gap-2.5 pt-2">
                  <AlertDialogCancel className="border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-black h-9 rounded-xl text-xs font-bold uppercase tracking-wider shadow-none">Back</AlertDialogCancel>
                  <AlertDialogAction onClick={confirmDialog} className="bg-red-600 text-white hover:bg-red-700 h-9 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm">
                    Cancel Order
                  </AlertDialogAction>
                </AlertDialogFooter>
              </>
            )}
          </AlertDialogContent>
        </AlertDialog>

        {/* DETAIL ORDER MODAL */}
        {detailOrder && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 sm:p-6 print:p-0 print:bg-white backdrop-blur-sm select-none">
            <Card
              id="print-section"
              className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white shadow-2xl border border-slate-100 rounded-2xl flex flex-col relative print:max-h-none print:shadow-none print:w-full print:m-0 print:overflow-visible"
            >
              <div className="flex items-center justify-between sticky top-0 bg-white border-b border-slate-100 px-6 py-3.5 z-10 no-print">
                <div>
                  <h2 className="text-xs font-black text-slate-900 tracking-tight uppercase flex items-center">
                    ORDER DETAILS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">{"\u6ce8\u6587\u660e\u7d30\u60c5\u5831"}</span>
                  </h2>
                  <p className="text-[10px] font-mono font-medium text-slate-400 mt-0.5">ID: {detailOrder.id.toUpperCase()}</p>
                </div>
                <div className="flex gap-2.5">
                  <Button size="sm" onClick={handlePrint} variant="secondary" className="bg-slate-100 text-slate-700 hover:bg-slate-200 text-[10px] font-bold uppercase tracking-wider h-8 rounded-xl px-3 shadow-none">
                    <Printer className="h-3.5 w-3.5 mr-1.5" />
                    Print Receipt
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 rounded-xl border border-slate-200 text-slate-400 hover:bg-slate-50"
                    onClick={() => {
                      setDetailOrder(null);
                      setDetailOrderItems([]);
                    }}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <CardContent className="p-6 sm:p-8 space-y-6">
                <div>
                  <div className="flex justify-between items-start border-b border-slate-100 pb-5 mb-5">
                    <div>
                      <h1 className="text-2xl font-black text-slate-900 tracking-tight font-mono">ORDER #{detailOrder.order_number || "N/A"}</h1>
                      <p className="text-xs font-medium text-slate-400 mt-1 uppercase tracking-wide">
                        {new Date(detailOrder.created_at).toLocaleString("en-US", {
                          weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
                        })}
                      </p>
                    </div>
                    <div className="text-right flex flex-col items-end">
                      <div className="text-2xl font-black font-mono text-slate-200 tracking-widest uppercase mb-1.5">
                        {detailOrder.payment_method === "cod" ? "COD" : "PAID"}
                      </div>
                      <Badge variant="outline" className={`text-[9px] font-black uppercase tracking-wider rounded px-1.5 py-0.5 shadow-none select-none no-print ${statusColors[detailOrder.status]}`}>
                        {detailOrder.status.replace("_", " ")}
                      </Badge>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-3">
                      <div>
                        <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Customer & Delivery</h3>
                        <p className="text-xs font-semibold text-slate-600 leading-relaxed normal-case">
                          {detailOrder.shipping_address || "No address provided"}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">Shipping Info</h3>
                        <div className="text-xs font-semibold text-slate-600 space-y-1.5">
                          <div className="flex justify-between">
                            <span className="text-slate-400 uppercase tracking-wider text-[10px]">Method:</span>
                            <span className="font-bold text-slate-700 capitalize">{detailOrder.shipping_method || "Standard"}</span>
                          </div>
                          {detailOrder.carrier && (
                            <div className="flex justify-between">
                              <span className="text-slate-400 uppercase tracking-wider text-[10px]">Carrier:</span>
                              <span className="font-bold text-slate-700">{detailOrder.carrier.toUpperCase()}</span>
                            </div>
                          )}
                          {detailOrder.tracking_number && (
                            <div className="flex justify-between">
                              <span className="text-slate-400 uppercase tracking-wider text-[10px]">Tracking:</span>
                              <span className="font-mono text-xs font-bold text-slate-800">{detailOrder.tracking_number}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {detailOrder.notes && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mt-4">
                      <h3 className="text-[10px] font-black text-amber-700 uppercase tracking-wider mb-2 flex items-center gap-2">
                        <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
                        Order Notes
                      </h3>
                      <p className="text-xs font-medium text-slate-700 leading-relaxed">
                        {detailOrder.notes}
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2.5">Order Summary</h3>
                  <div className="rounded-xl border border-slate-200/70 overflow-hidden bg-white shadow-none">
                    <Table>
                      <TableHeader className="bg-slate-50/60 border-b border-slate-100">
                        <TableRow className="hover:bg-transparent border-none">
                          <TableHead className="w-[60%] text-slate-400 font-bold text-[10px] uppercase tracking-wider h-10">Item</TableHead>
                          <TableHead className="text-center text-slate-400 font-bold text-[10px] uppercase tracking-wider h-10">Qty</TableHead>
                          <TableHead className="text-right text-slate-400 font-bold text-[10px] uppercase tracking-wider h-10 pr-4">Price</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detailOrderItems.length > 0 ? (
                          detailOrderItems.map((item: any, idx: number) => (
                            <TableRow key={idx} className="border-b border-slate-50 hover:bg-transparent">
                              <TableCell className="font-bold text-xs text-slate-800 uppercase max-w-[200px] truncate">
                                {item.product_name}
                              </TableCell>
                              <TableCell className="text-center text-xs font-bold font-mono text-slate-500">
                                {item.quantity}
                              </TableCell>
                              <TableCell className="text-right font-bold font-mono text-xs text-slate-800 pr-4">
                                {formatPrice(item.price * item.quantity)}
                              </TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow>
                            <TableCell colSpan={3} className="text-center py-8 text-slate-400 text-xs font-bold uppercase tracking-wider">
                              No items found
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                <div className="flex flex-col items-end pt-2 space-y-2">
                  <div className="w-full max-w-xs space-y-2 text-xs font-semibold">
                    <div className="flex justify-between text-slate-400 uppercase tracking-wider text-[10px]">
                      <span>Payment Method</span>
                      <span className="capitalize font-bold text-slate-700">{detailOrder.payment_method || "\u2014"}</span>
                    </div>
                    <div className="flex justify-between items-center border-t-2 border-slate-900 pt-3 mt-3">
                      <span className="text-xs font-black uppercase tracking-wider text-slate-800">Total Amount</span>
                      <span className="text-xl font-black font-mono text-slate-900">{formatPrice(detailOrder.total_price)}</span>
                    </div>
                  </div>
                </div>

                {getCancelReasonText(detailOrder.cancel_reason) && (
                  <div className="mt-6 bg-red-50/60 border border-red-100 rounded-xl p-4 no-print">
                    <h3 className="text-[10px] font-black text-red-800 uppercase tracking-wider mb-1">Cancellation Reason</h3>
                    <p className="text-xs font-bold text-red-600 normal-case">{getCancelReasonText(detailOrder.cancel_reason)}</p>
                  </div>
                )}

                {detailOrder.invoice_url && (
                  <div className="mt-4 text-center no-print pt-2">
                    <a
                      href={detailOrder.invoice_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-black uppercase tracking-wider text-blue-600 hover:text-blue-800 transition-colors"
                    >
                      View Original Invoice
                    </a>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        <style jsx global>{`
          @media print {
            body * {
              visibility: hidden;
            }
            #print-section, #print-section * {
              visibility: visible;
            }
            #print-section {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
              padding: 20px;
              box-shadow: none !important;
              border: none !important;
            }
            .no-print {
              display: none !important;
            }
            @page {
              margin: 1cm;
            }
          }
        `}</style>
      </CardContent>
    </Card>
  );
}
