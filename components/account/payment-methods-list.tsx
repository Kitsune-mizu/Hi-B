"use client";

import { useState } from "react";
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
  const [isLoading, setIsLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    card_number: "",
    card_holder: "",
    card_brand: "visa",
    expiry_date: "",
  });

  const handleAddPaymentMethod = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      !formData.card_number ||
      !formData.card_holder ||
      !formData.expiry_date
    ) {
      toast.error("Please fill in all required fields");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/payment-methods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method_type: "card",
          card_number: formData.card_number.replace(/\s/g, ""),
          card_holder: formData.card_holder,
          card_brand: formData.card_brand,
          expiry_date: formData.expiry_date,
          is_default: methods.length === 0,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to add payment method");
      }

      toast.success("Payment method added successfully");
      setFormData({
        card_number: "",
        card_holder: "",
        card_brand: "visa",
        expiry_date: "",
      });
      setShowForm(false);
      onMethodAdded?.();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to add payment method",
      );
    } finally {
      setIsLoading(false);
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
    } catch (error) {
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
    } catch (error) {
      toast.error("Failed to update payment method");
    }
  };

  return (
    <div className="space-y-4">
      {/* Add Payment Method Form */}
      {showForm && (
        <Card className="border-red-100 bg-red-50/5 rounded-2xl overflow-hidden shadow-none mt-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-black text-slate-900 tracking-tight flex items-center uppercase">
              NEW PAYMENT METHOD <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">新規登録</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddPaymentMethod} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="card_number" className="text-xs font-bold text-slate-500 uppercase tracking-wider">Card Number *</Label>
                  <Input
                    id="card_number"
                    placeholder="1234 5678 9012 3456"
                    value={formData.card_number}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        card_number: e.target.value,
                      }))
                    }
                    className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="card_holder" className="text-xs font-bold text-slate-500 uppercase tracking-wider">Card Holder Name *</Label>
                  <Input
                    id="card_holder"
                    placeholder="JOHN DOE"
                    value={formData.card_holder}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        card_holder: e.target.value.toUpperCase(),
                      }))
                    }
                    className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
                    required
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="card_brand" className="text-xs font-bold text-slate-500 uppercase tracking-wider">Card Network Brand *</Label>
                  <Select
                    value={formData.card_brand}
                    onValueChange={(value) =>
                      setFormData((prev) => ({
                        ...prev,
                        card_brand: value,
                      }))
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
                    value={formData.expiry_date}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        expiry_date: e.target.value,
                      }))
                    }
                    maxLength={5}
                    className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none font-mono"
                    required
                  />
                </div>
              </div>

              <div className="flex gap-2.5 pt-1">
                <Button 
                  type="submit" 
                  disabled={isLoading}
                  className="bg-slate-900 text-white hover:bg-slate-800 h-9 px-4 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors"
                >
                  {isLoading ? (
                    <div className="flex items-center gap-1.5">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Adding...</span>
                    </div>
                  ) : (
                    "Save Card"
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                  className="border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 h-9 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-none"
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Payment Methods Cards Grid */}
      {methods.length > 0 ? (
        <div className="space-y-3">
          {methods.map((method) => (
            <Card key={method.id} className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden transition-all duration-300 hover:border-slate-300">
              <CardContent className="p-5">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="h-10 w-10 shrink-0 bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-center text-slate-400">
                      <CreditCard className="h-5 w-5" />
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <p className="font-mono font-black text-sm text-slate-800 uppercase tracking-wider">
                          {/* PERBAIKAN 2: Proteksi opsional chaining (?.) untuk method.card_number jika datanya null */}
                          {method.card_brand?.toUpperCase()} •••• {method.card_number?.slice(-4) ?? "----"}
                        </p>
                        {method.is_default && (
                          <Badge className="bg-red-600 text-white rounded-md text-[9px] font-black uppercase px-1.5 py-0.5 tracking-wide shadow-none border-none select-none">
                            Default / 既定
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wide">
                        Holder: {method.card_holder} <span className="mx-1 text-slate-200">|</span> Expires: {method.expiry_date}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2 shrink-0">
                    {!method.is_default && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleSetDefault(method.id)}
                        className="border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 h-8 rounded-lg text-[10px] font-bold uppercase tracking-wider shadow-none"
                      >
                        <Check className="h-3.5 w-3.5 mr-1 text-slate-400" />
                        Set Default
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDeleteMethod(method.id)}
                      className="border-slate-200 text-slate-400 hover:border-red-200 hover:text-red-600 hover:bg-red-50/30 h-8 w-8 p-0 rounded-lg shadow-none"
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
            japaneseTitle="決済方法未登録"
            japaneseSubtitle="お支払い方法が登録されていません"
            description="Add a payment method above for a faster and smoother checkout."
            kanjiWatermark="払"
            compact
          />
        )
      )}

      {/* Main Add Trigger Button */}
      {!showForm && (
        <Button
          variant="outline"
          className="w-full border-slate-200 text-slate-600 bg-white hover:bg-slate-50 hover:text-slate-900 h-10 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-sm flex items-center justify-center gap-1.5"
          onClick={() => setShowForm(true)}
        >
          <Plus className="h-3.5 w-3.5 text-slate-400" />
          Add Payment Method
        </Button>
      )}
    </div>
  );
}