"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Download, Eye, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface InvoiceDisplayProps {
  orderId: string;
  orderNumber?: string | null;
  embedded?: boolean;
}

export function InvoiceDisplay({
  orderId,
  orderNumber,
  embedded = false,
}: InvoiceDisplayProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleDownloadInvoice = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/orders/${orderId}/invoice?format=pdf`);

      if (!response.ok) {
        throw new Error("Failed to download invoice");
      }

      const blob = await response.blob();
      if (typeof window !== "undefined") {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `invoice-${orderNumber || orderId}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }

      toast.success("Invoice downloaded successfully");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to download invoice",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleViewInvoice = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/orders/${orderId}/invoice`);

      if (!response.ok) {
        throw new Error("Failed to view invoice");
      }

      const html = await response.text();
      const invoiceUrl = window.URL.createObjectURL(
        new Blob([html], { type: "text/html;charset=utf-8" }),
      );
      const newWindow = window.open(invoiceUrl, "_blank");

      if (!newWindow) {
        window.URL.revokeObjectURL(invoiceUrl);
        throw new Error("Please allow pop-ups to view the invoice.");
      }

      newWindow.opener = null;
      window.setTimeout(() => window.URL.revokeObjectURL(invoiceUrl), 60_000);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to view invoice",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const buttonsContent = (
    <div className="flex flex-col gap-2.5">
      <Button
        onClick={handleViewInvoice}
        disabled={isLoading}
        variant="outline"
        className="w-full h-10 px-4 rounded-full border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 text-xs font-bold uppercase tracking-wider transition-colors shadow-2xs whitespace-nowrap"
      >
        {isLoading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin mr-2 shrink-0" />
        ) : (
          <Eye className="h-3.5 w-3.5 mr-2 shrink-0" />
        )}
        <span>View Invoice</span>
      </Button>

      <Button
        onClick={handleDownloadInvoice}
        disabled={isLoading}
        className="w-full h-10 px-4 rounded-full bg-slate-950 text-white hover:bg-slate-800 hover:text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-2xs whitespace-nowrap"
      >
        {isLoading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin mr-2 shrink-0" />
        ) : (
          <Download className="h-3.5 w-3.5 mr-2 shrink-0" />
        )}
        <span>Download PDF</span>
      </Button>
    </div>
  );

  if (embedded) {
    return buttonsContent;
  }

  return (
    <Card className="border-slate-200/75 shadow-sm rounded-2xl bg-white/95 overflow-hidden">
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
          INVOICE <span className="text-red-600 mx-1.5 font-bold normal-case">/</span>{" "}
          <span className="normal-case font-bold text-slate-500">領収書</span>
        </CardTitle>
      </CardHeader>

      <CardContent className="pt-2">{buttonsContent}</CardContent>
    </Card>
  );
}