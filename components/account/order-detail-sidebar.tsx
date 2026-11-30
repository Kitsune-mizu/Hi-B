"use client";

import { useState } from "react";
import { m, AnimatePresence } from "motion/react";
import {
  MapPin,
  CreditCard,
  Truck,
  FileText,
  ChevronDown,
  StickyNote,
} from "lucide-react";
import { InvoiceDisplay } from "@/components/account/invoice-display";
import { CancelOrderButton } from "@/components/account/cancel-order-button";
import { cn } from "@/lib/utils";

interface OrderDetailSidebarProps {
  orderId: string;
  orderNumber?: string | null;
  orderStatus: string;
  shippingAddress?: string | null;
  paymentMethod?: string | null;
  shippingMethod?: string | null;
  notes?: string | null;
  canCancel: boolean;
}

type SectionKey = "address" | "payment" | "shipping" | "notes" | "invoice";

export function OrderDetailSidebar({
  orderId,
  orderNumber,
  orderStatus,
  shippingAddress,
  paymentMethod,
  shippingMethod,
  notes,
  canCancel,
}: OrderDetailSidebarProps) {
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    address: false,
    payment: false,
    shipping: false,
    notes: false,
    invoice: true,
  });

  const toggleSection = (key: SectionKey) => {
    setOpenSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return (
    <div className="space-y-3">
      {/* 1. Shipping Address Dropdown */}
      <div className="rounded-2xl border border-slate-200/75 bg-white/95 shadow-sm overflow-hidden transition-colors">
        <button
          type="button"
          onClick={() => toggleSection("address")}
          aria-expanded={openSections.address}
          className="w-full flex items-center justify-between gap-2 px-4 py-3.5 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <MapPin className="h-3.5 w-3.5 text-red-600 shrink-0" />
            <span className="text-xs font-black text-slate-900 tracking-tight uppercase truncate">
              SHIPPING ADDRESS{" "}
              <span className="text-red-600 mx-1 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                お届け先住所
              </span>
            </span>
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-slate-400 shrink-0 transition-transform duration-200",
              openSections.address && "rotate-180 text-slate-700",
            )}
          />
        </button>

        <AnimatePresence initial={false}>
          {openSections.address && (
            <m.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-4 pt-2 border-t border-dashed border-slate-100">
                <p className="text-xs font-medium text-slate-600 whitespace-pre-line leading-relaxed">
                  {shippingAddress || "Not provided"}
                </p>
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </div>

      {/* 2. Payment Method Dropdown */}
      <div className="rounded-2xl border border-slate-200/75 bg-white/95 shadow-sm overflow-hidden transition-colors">
        <button
          type="button"
          onClick={() => toggleSection("payment")}
          aria-expanded={openSections.payment}
          className="w-full flex items-center justify-between gap-2 px-4 py-3.5 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <CreditCard className="h-3.5 w-3.5 text-red-600 shrink-0" />
            <span className="text-xs font-black text-slate-900 tracking-tight uppercase truncate">
              PAYMENT METHOD{" "}
              <span className="text-red-600 mx-1 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                支払い方法
              </span>
            </span>
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-slate-400 shrink-0 transition-transform duration-200",
              openSections.payment && "rotate-180 text-slate-700",
            )}
          />
        </button>

        <AnimatePresence initial={false}>
          {openSections.payment && (
            <m.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-4 pt-2 border-t border-dashed border-slate-100">
                <p className="text-xs font-bold text-slate-700 capitalize">
                  {paymentMethod === "cod"
                    ? "Cash on Delivery"
                    : paymentMethod || "Not specified"}
                </p>
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </div>

      {/* 3. Shipping Method Dropdown */}
      <div className="rounded-2xl border border-slate-200/75 bg-white/95 shadow-sm overflow-hidden transition-colors">
        <button
          type="button"
          onClick={() => toggleSection("shipping")}
          aria-expanded={openSections.shipping}
          className="w-full flex items-center justify-between gap-2 px-4 py-3.5 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Truck className="h-3.5 w-3.5 text-red-600 shrink-0" />
            <span className="text-xs font-black text-slate-900 tracking-tight uppercase truncate">
              SHIPPING METHOD{" "}
              <span className="text-red-600 mx-1 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                配送方法
              </span>
            </span>
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-slate-400 shrink-0 transition-transform duration-200",
              openSections.shipping && "rotate-180 text-slate-700",
            )}
          />
        </button>

        <AnimatePresence initial={false}>
          {openSections.shipping && (
            <m.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-4 pt-2 border-t border-dashed border-slate-100">
                <p className="text-xs font-bold text-slate-700 capitalize">
                  {shippingMethod || "Standard"} Shipping
                </p>
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </div>

      {/* 4. Order Notes Dropdown (jika ada) */}
      {notes && (
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 shadow-sm overflow-hidden transition-colors">
          <button
            type="button"
            onClick={() => toggleSection("notes")}
            aria-expanded={openSections.notes}
            className="w-full flex items-center justify-between gap-2 px-4 py-3.5 text-left hover:bg-amber-50/80 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <StickyNote className="h-3.5 w-3.5 text-amber-600 shrink-0" />
              <span className="text-xs font-black text-amber-800 tracking-tight uppercase truncate">
                ORDER NOTES{" "}
                <span className="text-amber-600 mx-1 font-bold normal-case">/</span>
                <span className="normal-case font-bold text-amber-700">
                  備考
                </span>
              </span>
            </span>
            <ChevronDown
              className={cn(
                "h-4 w-4 text-amber-500 shrink-0 transition-transform duration-200",
                openSections.notes && "rotate-180 text-amber-700",
              )}
            />
          </button>

          <AnimatePresence initial={false}>
            {openSections.notes && (
              <m.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="px-4 pb-4 pt-2 border-t border-dashed border-amber-200/70">
                  <p className="text-xs font-medium text-slate-700 whitespace-pre-line leading-relaxed">
                    {notes}
                  </p>
                </div>
              </m.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* 5. Invoice Dropdown */}
      <div className="rounded-2xl border border-slate-200/75 bg-white/95 shadow-sm overflow-hidden transition-colors">
        <button
          type="button"
          onClick={() => toggleSection("invoice")}
          aria-expanded={openSections.invoice}
          className="w-full flex items-center justify-between gap-2 px-4 py-3.5 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <FileText className="h-3.5 w-3.5 text-red-600 shrink-0" />
            <span className="text-xs font-black text-slate-900 tracking-tight uppercase truncate">
              INVOICE{" "}
              <span className="text-red-600 mx-1 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">
                領収書
              </span>
            </span>
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-slate-400 shrink-0 transition-transform duration-200",
              openSections.invoice && "rotate-180 text-slate-700",
            )}
          />
        </button>

        <AnimatePresence initial={false}>
          {openSections.invoice && (
            <m.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-4 pt-2.5 border-t border-dashed border-slate-100">
                <InvoiceDisplay
                  orderId={orderId}
                  orderNumber={orderNumber}
                  embedded
                />
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </div>

      {/* 6. Cancel Order Action */}
      {canCancel && (
        <div className="pt-1">
          <CancelOrderButton orderId={orderId} orderStatus={orderStatus} />
        </div>
      )}
    </div>
  );
}