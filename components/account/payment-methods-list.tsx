"use client";

import { useState } from "react";
import { m, AnimatePresence } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Trash2, Check, CreditCard, Plus } from "lucide-react";
import type { SavedPaymentMethod } from "@/lib/types";
import { EmptyAccentCard } from "@/components/ui/empty-accent-card";
import {
  paymentMethodFormSchema,
  type PaymentMethodFormValues,
} from "@/lib/validations";

interface PaymentMethodsListProps {
  methods: SavedPaymentMethod[];
  onMethodAdded?: () => void;
}

const CARD_BRANDS = [
  { value: "visa", label: "Visa" },
  { value: "mastercard", label: "Mastercard" },
  { value: "citrus", label: "Citrus" },
  { value: "amex", label: "American Express" },
  { value: "discover", label: "Discover" },
];

export function PaymentMethodsList({
  methods = [],
  onMethodAdded,
}: PaymentMethodsListProps) {
  const [showForm, setShowForm] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { isSubmitting, errors },
  } = useForm<PaymentMethodFormValues>({
    resolver: zodResolver(paymentMethodFormSchema),
    defaultValues: {
      card_number: "",
      card_holder: "",
      card_brand: "visa",
      expiry_date: "",
    },
  });

  const cardBrand = watch("card_brand");

  const onValidSubmit = async (values: PaymentMethodFormValues) => {
    try {
      const response = await fetch("/api/payment-methods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method_type: "card",
          card_number: values.card_number.replace(/\s/g, ""),
          card_holder: values.card_holder.toUpperCase(),
          card_brand: values.card_brand,
          expiry_date: values.expiry_date,
          is_default: methods.length === 0,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to add payment method");
      }

      toast.success("Payment method added successfully");
      reset();
      setShowForm(false);
      onMethodAdded?.();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to add payment method",
      );
    }
  };

  const handleDeleteMethod = async (id: string) => {
    if (!confirm("Are you sure you want to delete this payment method?"))
      return;

    try {
      const response = await fetch(`/api/payment-methods/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Failed to delete");

      toast.success("Payment method deleted");
      onMethodAdded?.();
    } catch {
      toast.error("Failed to delete payment method");
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      const response = await fetch(`/api/payment-methods/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_default: true }),
      });

      if (!response.ok) throw new Error("Failed to update");

      toast.success("Default payment method updated");
      onMethodAdded?.();
    } catch {
      toast.error("Failed to update payment method");
    }
  };

  return (
    <div className="space-y-4">
      <AnimatePresence>
      {showForm && (
        <m.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
        <Card className="border-red-100 bg-red-50/5 rounded-2xl overflow-hidden shadow-none mt-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-black text-slate-900 tracking-tight flex flex-wrap items-center uppercase">
              NEW PAYMENT METHOD <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">{"\u65b0\u898f\u767b\u9332"}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onValidSubmit)} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="card_number" className="text-xs font-bold text-slate-500 uppercase tracking-wider">Card Number *</Label>
                  <Input
                    id="card_number"
                    placeholder="1234 5678 9012 3456"
                    {...register("card_number")}
                    className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
                  />
                  {errors.card_number && (
                    <p className="text-[11px] font-medium text-red-500">{errors.card_number.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="card_holder" className="text-xs font-bold text-slate-500 uppercase tracking-wider">Card Holder Name *</Label>
                  <Input
                    id="card_holder"
                    placeholder="JOHN DOE"
                    {...register("card_holder", {
                      onChange: (e) => {
                        setValue("card_holder", e.target.value.toUpperCase(), {
                          shouldValidate: true,
                        });
                      },
                    })}
                    className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
                  />
                  {errors.card_holder && (
                    <p className="text-[11px] font-medium text-red-500">{errors.card_holder.message}</p>
                  )}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="card_brand" className="text-xs font-bold text-slate-500 uppercase tracking-wider">Card Network Brand *</Label>
                  <Select
                    value={cardBrand}
                    onValueChange={(value) =>
                      setValue("card_brand", value, { shouldValidate: true })
                    }
                  >
                    <SelectTrigger className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus:ring-1 focus:ring-slate-400 shadow-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-slate-200 shadow-lg">
                      {CARD_BRANDS.map((brand) => (
                        <SelectItem key={brand.value} value={brand.value} className="text-sm rounded-lg">
                          {brand.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="expiry_date" className="text-xs font-bold text-slate-500 uppercase tracking-wider">Expiry Date (MM/YY) *</Label>
                  <Input
                    id="expiry_date"
                    placeholder="12/28"
                    {...register("expiry_date")}
                    maxLength={5}
                    className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none font-mono"
                  />
                  {errors.expiry_date && (
                    <p className="text-[11px] font-medium text-red-500">{errors.expiry_date.message}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    reset();
                    setShowForm(false);
                  }}
                  className="h-10 w-full rounded-full border-slate-200 bg-white px-5 text-xs font-bold uppercase tracking-wider text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 shadow-none sm:h-9 sm:w-auto"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-10 w-full rounded-full bg-slate-950 px-6 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-800 hover:text-white shadow-sm sm:h-9 sm:w-auto"
                >
                  {isSubmitting ? (
                    <div className="flex items-center gap-1.5">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Adding...</span>
                    </div>
                  ) : (
                    "Save Card"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
        </m.div>
      )}
      </AnimatePresence>

      {/* Payment Methods Cards Grid */}
      {methods.length > 0 ? (
        <div className="space-y-3">
          {methods.map((method) => (
            <Card key={method.id} className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden transition-all duration-300 hover:border-slate-300">
              <CardContent className="p-4 sm:p-5">
                <div className="flex flex-col justify-between gap-3.5 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="h-10 w-10 shrink-0 bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-center text-slate-500">
                      <CreditCard className="h-5 w-5" />
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-mono font-black text-sm text-slate-800 uppercase tracking-wider">
                          {method.card_brand?.toUpperCase()} {"\u2022\u2022\u2022\u2022"} {method.card_number?.slice(-4) ?? "----"}
                        </p>
                        {method.is_default && (
                          <Badge className="bg-red-600 text-white rounded-full text-[9px] font-black uppercase px-2 py-0.5 tracking-wide shadow-none border-none select-none">
                            Default / {"\u65e2\u5b9a"}
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide break-words">
                        Holder: {method.card_holder} <span className="mx-1 text-slate-300">|</span> Expires: {method.expiry_date}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 sm:shrink-0 sm:border-t-0 sm:pt-0">
                    {!method.is_default && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleSetDefault(method.id)}
                        className="h-8 rounded-full border-slate-200 bg-white px-3.5 text-[10px] font-bold uppercase tracking-wider text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 shadow-none"
                      >
                        <Check className="h-3.5 w-3.5 mr-1 text-slate-500" />
                        Set Default
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="icon-sm"
                      aria-label="Delete payment method"
                      onClick={() => handleDeleteMethod(method.id)}
                      className="rounded-full border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 shadow-none"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        !showForm && (
          <EmptyAccentCard
            icon={<CreditCard className="h-5 w-5" />}
            title="No Payment Methods"
            japaneseTitle={"\u6c7a\u6e08\u65b9\u6cd5\u672a\u767b\u9332"}
            japaneseSubtitle={"\u304a\u652f\u6255\u3044\u65b9\u6cd5\u304c\u767b\u9332\u3055\u308c\u3066\u3044\u307e\u305b\u3093"}
            description="Add a payment method above for a faster and smoother checkout."
            kanjiWatermark={"\u6255"}
            compact
          />
        )
      )}

      {!showForm && (
        <Button
          variant="outline"
          className="h-10 w-full rounded-full border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 text-xs font-bold uppercase tracking-wider transition-colors shadow-sm flex items-center justify-center gap-1.5"
          onClick={() => setShowForm(true)}
        >
          <Plus className="h-3.5 w-3.5 text-slate-500" />
          Add Payment Method
        </Button>
      )}
    </div>
  );
}