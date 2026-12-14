"use client";

import { useMemo, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { toast } from "sonner";
import { createOrderAction } from "@/app/actions/orders";
import { checkoutFormSchema, type CheckoutFormValues } from "@/lib/validations";
import { validateStock } from "@/lib/helpers/stock-helpers";
import { checkRateLimit } from "@/lib/helpers/security-helpers";
import { validatePhone } from "@/lib/helpers/address-helpers";
import { formatAddress, type AddressRecord } from "@/lib/account/address-utils";
import { CreditCard, Truck, Banknote, Loader2, ExternalLink, AlertCircle } from "lucide-react";
import type { User, SavedPaymentMethod } from "@/lib/types";
import {
  SHIPPING_METHODS,
  SHIPPING_OPTIONS,
  getDefaultCarrier,
  type ShippingMethod,
  type Carrier,
} from "@/lib/constants/shipping";
import { cn } from "@/lib/utils";

export interface CheckoutCartItem {
  id: string;
  quantity: number;
  product_id: string;
  products: {
    id: string;
    name: string;
    slug: string;
    price: number;
    discount_price: number | null;
    image_url: string | null;
    payment_methods?: ("card" | "cod")[] | null;
  } | null;
}

interface CheckoutFormProps {
  user: User | null;
  addresses?: AddressRecord[];
  cartItems: CheckoutCartItem[];
  onShippingMethodChange: (method: ShippingMethod) => void;
}

export function CheckoutForm({
  user,
  addresses = [],
  cartItems,
  onShippingMethodChange,
}: CheckoutFormProps) {
  const router = useRouter();
  const [savedCards, setSavedCards] = useState<SavedPaymentMethod[]>([]);
  const [selectedCardId, setSelectedCardId] = useState<string>("");
  const [isLoadingCards, setIsLoadingCards] = useState(true);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { isSubmitting, errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: {
      paymentMethod: "card",
      shippingMethod: SHIPPING_METHODS.STANDARD,
      carrier: getDefaultCarrier(SHIPPING_METHODS.STANDARD),
      notes: "",
    },
  });

  const shippingMethod = watch("shippingMethod");
  const carrier = watch("carrier");
  const paymentMethod = watch("paymentMethod");
  const notes = watch("notes");

  useEffect(() => {
    let active = true;

    async function loadSavedCards() {
      try {
        const res = await fetch("/api/payment-methods");
        if (!res.ok) return;
        const data = (await res.json()) as SavedPaymentMethod[];
        if (!active || !Array.isArray(data)) return;

        setSavedCards(data);
        const defaultCard = data.find((c) => c.is_default) || data[0];
        if (defaultCard?.id) {
          setSelectedCardId(defaultCard.id);
        }
      } catch {
        // Ignore non-fatal fetch error
      } finally {
        if (active) setIsLoadingCards(false);
      }
    }

    loadSavedCards();
    return () => {
      active = false;
    };
  }, []);

  const defaultAddress = useMemo(
    () => addresses.find((addr) => addr.isDefault) ?? addresses[0] ?? null,
    [addresses],
  );
  const [selectedAddressId, setSelectedAddressId] = useState(
    () => defaultAddress?.id ?? "",
  );
  const selectedAddress = useMemo(
    () =>
      addresses.find((address) => address.id === selectedAddressId) ??
      defaultAddress,
    [addresses, defaultAddress, selectedAddressId],
  );

  useEffect(() => {
    if (!addresses.some((address) => address.id === selectedAddressId)) {
      setSelectedAddressId(defaultAddress?.id ?? "");
    }
  }, [addresses, defaultAddress, selectedAddressId]);

  const getMultiLineAddress = () => {
    if (selectedAddress) {
      const formatted = formatAddress(selectedAddress);
      if (formatted) return formatted;
    }

    if (!user?.address) return "";

    const parts = user.address.split(/,|\n/).map((p) => p.trim()).filter(Boolean);
    if (parts.length <= 3) return user.address;

    const country = parts.pop() || "";
    const postalCode = parts.pop() || "";
    const province = parts.pop() || "";
    const city = parts.pop() || "";
    const district = parts.pop() || "";
    const subdistrict = parts.length > 1 ? parts.pop() || "" : "";
    const street = parts.join(", ") || "";

    const line1 = street;
    const line2 = [subdistrict, district].filter(Boolean).join(", ");
    const line3 = [city, province, postalCode].filter(Boolean).join(", ");
    const line4 = country;

    const finalAddress = [line1, line2, line3, line4]
      .filter((line) => line && line.trim().length > 0)
      .join("\n");

    return finalAddress ? finalAddress + "." : "";
  };

  const profileName =
    selectedAddress?.recipientName?.trim() || user?.name?.trim() || "";
  const profilePhone =
    selectedAddress?.recipientPhone?.trim() || user?.phone?.trim() || "";
  const profileAddress = getMultiLineAddress();

  const allowedPaymentMethods = useMemo<Array<"card" | "cod">>(() => {
    const allMethods: Array<"card" | "cod"> = ["card", "cod"];
    const validItems = cartItems.filter((item) => item.products !== null);
    if (validItems.length === 0) return allMethods;

    return allMethods.filter((method) =>
      validItems.every((item) => {
        const methods = item.products?.payment_methods;
        if (!Array.isArray(methods) || methods.length === 0) return true;
        return methods.some((m) => m.toLowerCase() === method);
      })
    );
  }, [cartItems]);

  const hasPaymentConflict =
    cartItems.some((item) => item.products !== null) &&
    allowedPaymentMethods.length === 0;

  const effectivePaymentMethod: "card" | "cod" =
    allowedPaymentMethods.includes(paymentMethod)
      ? paymentMethod
      : (allowedPaymentMethods[0] ?? "card");

  const missingFields = useMemo(() => {
    const missing: string[] = [];

    if (!profileName) {
      missing.push("Full Name (Contact Information)");
    }

    if (!profilePhone) {
      missing.push("Phone Number (Addresses or Profile)");
    } else if (!validatePhone(profilePhone)) {
      missing.push("Valid Phone Number (10–15 digits in Addresses or Profile)");
    }

    if (!profileAddress) {
      missing.push("Shipping Address");
    }

    if (!shippingMethod) {
      missing.push("Shipping Service");
    }

    if (!carrier) {
      missing.push("Courier");
    }

    if (hasPaymentConflict) {
      missing.push("Compatible Payment Method (remove conflicting Card-only / COD-only items)");
    } else if (!effectivePaymentMethod) {
      missing.push("Payment Method");
    }

    return missing;
  }, [
    profileName,
    profilePhone,
    profileAddress,
    shippingMethod,
    carrier,
    hasPaymentConflict,
    effectivePaymentMethod,
  ]);

  const isFormValid = missingFields.length === 0;

  const onValidSubmit = async (values: CheckoutFormValues) => {
    if (!isFormValid) {
      toast.error(`Missing required checkout information: ${missingFields.join(", ")}`);
      return;
    }

    const flatAddressForDB = profileAddress.replace(/\n/g, ", ");

    const rateLimitCheck = await checkRateLimit("checkout");
    if (!rateLimitCheck.allowed) {
      toast.error("Too many checkout attempts. Please try again later.");
      return;
    }

    const stockItems = cartItems
      .filter((item) => item.products)
      .map((item) => ({
        product_id: item.product_id,
        quantity: item.quantity,
      }));

    const stockValidation = await validateStock(stockItems);
    if (!stockValidation.isValid) {
      if (stockValidation.insufficientItems && stockValidation.insufficientItems.length > 0) {
        const itemsList = stockValidation.insufficientItems
          .map((item) => `${item.productName} (requested: ${item.requested}, available: ${item.available})`)
          .join(", ");
        toast.error(`Out of stock: ${itemsList}`);
      } else {
        toast.error(stockValidation.message || "Stock validation failed");
      }
      return;
    }

    const cartSignature = JSON.stringify(
      cartItems
        .map(({ id, quantity }) => ({ id, quantity }))
        .sort((left, right) => left.id.localeCompare(right.id)),
    );
    const idempotencyStorageKey = `checkout-idempotency:${user?.id ?? "anonymous"}`;
    let idempotencyKey: string;

    try {
      const savedRequest = sessionStorage.getItem(idempotencyStorageKey);
      let savedValue: { cartSignature?: unknown; key?: unknown } | null = null;
      if (savedRequest) {
        try {
          savedValue = JSON.parse(savedRequest) as {
            cartSignature?: unknown;
            key?: unknown;
          };
        } catch {
          savedValue = null;
        }
      }

      idempotencyKey =
        savedValue?.cartSignature === cartSignature &&
        typeof savedValue.key === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          savedValue.key,
        )
          ? savedValue.key
          : crypto.randomUUID();

      sessionStorage.setItem(
        idempotencyStorageKey,
        JSON.stringify({ cartSignature, key: idempotencyKey }),
      );
    } catch (error) {
      console.error("Could not persist checkout retry key:", error);
      toast.error("Checkout could not start safely. Please enable session storage and retry.");
      return;
    }

    const result = await createOrderAction({
      paymentMethod: effectivePaymentMethod,
      shippingMethod: values.shippingMethod,
      carrier: values.carrier as Carrier,
      shippingAddress: `${profileName}\n${flatAddressForDB}\n${profilePhone}`,
      idempotencyKey,
      notes: values.notes,
    });

    if (result.error) {
      toast.error(result.error);
      return;
    }

    window.dispatchEvent(new Event("orders:changed"));

    if (effectivePaymentMethod === "card" && result.orderId) {
      try {
        const stripeRes = await fetch("/api/checkout/stripe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: result.orderId }),
        });

        const stripeData = await stripeRes.json();
        if (stripeRes.ok && stripeData?.configured && stripeData?.checkoutUrl) {
          toast.success("Redirecting to secure payment gateway...");
          window.location.href = stripeData.checkoutUrl;
          return;
        }
      } catch {
        // Fallback ke halaman sukses lokal jika gateway tidak terkonfigurasi
      }
    }

    toast.success("Order placed successfully!");
    router.push(`/checkout/success?orderId=${result.orderId}`);
  };

  return (
    <form onSubmit={handleSubmit(onValidSubmit)} className="space-y-6">
      {/* 1. CONTACT INFORMATION */}
      <Card className="relative border-slate-200/75 shadow-sm rounded-2xl bg-white/95 overflow-hidden">
        <span aria-hidden="true" className="pointer-events-none select-none absolute bottom-2 right-2 h-2 w-2 border-b-[1.5px] border-r-[1.5px] border-slate-300/75" />
        <CardHeader className="pb-4 bg-slate-50/30 border-b border-slate-100">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <span className="font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-100 px-1.5 py-0.5 rounded mr-2 select-none">01</span>
            CONTACT INFORMATION <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">{"\u9023\u7d61\u5148"}</span>
          </CardTitle>
        </CardHeader>

        <CardContent className="p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Full Name
              </Label>
              <Input
                id="name"
                name="name"
                value={profileName}
                placeholder="Not set"
                disabled
                className="h-10 rounded-xl border-slate-200 bg-slate-50 text-slate-700 text-sm shadow-none cursor-not-allowed select-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone" className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Phone Number
              </Label>
              <Input
                id="phone"
                name="phone"
                type="tel"
                value={profilePhone}
                placeholder="Not set"
                disabled
                className="h-10 rounded-xl border-slate-200 bg-slate-50 text-slate-700 text-sm shadow-none cursor-not-allowed select-none"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. SHIPPING ADDRESS */}
      <Card className="relative border-slate-200/75 shadow-sm rounded-2xl bg-white/95 overflow-hidden">
        <span aria-hidden="true" className="pointer-events-none select-none absolute bottom-2 right-2 h-2 w-2 border-b-[1.5px] border-r-[1.5px] border-slate-300/75" />
        <CardHeader className="pb-4 bg-slate-50/30 border-b border-slate-100">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <span className="font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-100 px-1.5 py-0.5 rounded mr-2 select-none">02</span>
            SHIPPING ADDRESS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">{"\u304a\u5c4a\u3051\u5148\u4f4f\u6240"}</span>
          </CardTitle>
        </CardHeader>

        <CardContent className="p-6">
          <div className="space-y-3">
            {addresses.length > 1 && (
              <div className="space-y-1.5">
                <Label htmlFor="checkout-address" className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Choose Saved Address
                </Label>
                <Select
                  value={selectedAddress?.id ?? ""}
                  onValueChange={setSelectedAddressId}
                >
                  <SelectTrigger id="checkout-address" className="h-11 rounded-xl border-slate-200 bg-white">
                    <SelectValue placeholder="Select a delivery address" />
                  </SelectTrigger>
                  <SelectContent>
                    {addresses.map((address) => (
                      <SelectItem key={address.id} value={address.id}>
                        {address.label} — {address.city}
                        {address.isDefault ? " (Default)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="fullAddress" className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Delivery Destination
              </Label>
              <Textarea
              id="fullAddress"
              name="fullAddress"
              value={profileAddress}
              placeholder="No shipping address saved yet."
              disabled
              className="bg-slate-50 border-slate-200 text-slate-800 text-sm rounded-xl p-4 resize-none shadow-none cursor-not-allowed select-none font-sans leading-relaxed min-h-[140px]"
              rows={4}
            />
            <p className="text-[11px] font-medium text-slate-400 pl-1 mt-2">
              To change delivery destination or contact details, please update your{" "}
              <Link href="/account/addresses" className="font-bold text-red-600 hover:underline">
                saved addresses
              </Link>{" "}
              or{" "}
              <Link href="/account/profile" className="font-bold text-red-600 hover:underline">
                account profile
              </Link>
              .
            </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. SHIPPING METHOD */}
      <Card className="relative border-slate-200/75 shadow-sm rounded-2xl bg-white/95 overflow-hidden">
        <span aria-hidden="true" className="pointer-events-none select-none absolute bottom-2 right-2 h-2 w-2 border-b-[1.5px] border-r-[1.5px] border-slate-300/75" />
        <CardHeader className="pb-4 bg-slate-50/30 border-b border-slate-100">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <span className="font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-100 px-1.5 py-0.5 rounded mr-2 select-none">03</span>
            SHIPPING SERVICE <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">{"\u914d\u9001\u30b5\u30fc\u30d3\u30b9"}</span>
          </CardTitle>
        </CardHeader>

        <CardContent className="p-6">
          <RadioGroup
            value={shippingMethod}
            onValueChange={(value) => {
              const nextMethod = value as ShippingMethod;
              setValue("shippingMethod", nextMethod, { shouldValidate: true });
              setValue("carrier", getDefaultCarrier(nextMethod), { shouldValidate: true });
              onShippingMethodChange(nextMethod);
            }}
            className="space-y-3"
          >
            <div className={cn(
              "flex items-center space-x-3 rounded-xl border p-4 transition-all shadow-sm bg-white cursor-pointer",
              shippingMethod === SHIPPING_METHODS.STANDARD ? "border-slate-400 bg-slate-50/20" : "border-slate-200 hover:bg-red-50/20"
            )}>
              <RadioGroupItem
                value={SHIPPING_METHODS.STANDARD}
                id="standard"
                className="text-slate-900 border-slate-300 focus:ring-slate-400"
              />
              <Label htmlFor="standard" className="flex flex-1 cursor-pointer items-center gap-3.5 select-none">
                <div className="bg-slate-100 text-slate-600 p-2 rounded-xl shrink-0">
                  <Truck className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-bold text-sm text-slate-900">Standard Delivery</p>
                  <p className="text-xs text-slate-400 font-medium mt-0.5">5-7 business days</p>
                </div>
              </Label>
            </div>

            <div className={cn(
              "flex items-center space-x-3 rounded-xl border p-4 transition-all shadow-sm bg-white cursor-pointer",
              shippingMethod === SHIPPING_METHODS.EXPRESS ? "border-slate-400 bg-slate-50/20" : "border-slate-200 hover:bg-red-50/20"
            )}>
              <RadioGroupItem
                value={SHIPPING_METHODS.EXPRESS}
                id="express"
                className="text-slate-900 border-slate-300 focus:ring-slate-400"
              />
              <Label htmlFor="express" className="flex flex-1 cursor-pointer items-center gap-3.5 select-none">
                <div className="bg-slate-100 text-slate-600 p-2 rounded-xl shrink-0">
                  <Truck className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-bold text-sm text-slate-900">Express Delivery</p>
                  <p className="text-xs text-slate-400 font-medium mt-0.5">2-3 business days</p>
                </div>
              </Label>
            </div>
          </RadioGroup>
        </CardContent>
      </Card>

      {/* 4. COURIER */}
      <Card className="relative border-slate-200/75 shadow-sm rounded-2xl bg-white/95 overflow-hidden">
        <span aria-hidden="true" className="pointer-events-none select-none absolute bottom-2 right-2 h-2 w-2 border-b-[1.5px] border-r-[1.5px] border-slate-300/75" />
        <CardHeader className="pb-4 bg-slate-50/30 border-b border-slate-100">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <span className="font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-100 px-1.5 py-0.5 rounded mr-2 select-none">04</span>
            SELECT COURIER <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">{"\u914d\u9001\u696d\u8005\u9078\u629e"}</span>
          </CardTitle>
        </CardHeader>

        <CardContent className="p-6">
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Courier *</Label>
            <Select
              value={carrier}
              onValueChange={(value) =>
                setValue("carrier", value as Carrier, { shouldValidate: true })
              }
            >
              <SelectTrigger className="bg-white rounded-xl shadow-sm border-slate-200 h-10 text-slate-700 focus:ring-slate-400">
                <SelectValue placeholder="Select courier" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-200 shadow-md">
                {SHIPPING_OPTIONS[shippingMethod].map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    className="rounded-lg font-medium text-slate-700 focus:bg-red-50 focus:text-slate-950 transition-colors cursor-pointer"
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.carrier && (
              <p className="text-[11px] font-medium text-red-500">{errors.carrier.message}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 5. PAYMENT */}
      <Card className="relative border-slate-200/75 shadow-sm rounded-2xl bg-white/95 overflow-hidden">
        <span aria-hidden="true" className="pointer-events-none select-none absolute bottom-2 right-2 h-2 w-2 border-b-[1.5px] border-r-[1.5px] border-slate-300/75" />
        <CardHeader className="pb-4 bg-slate-50/30 border-b border-slate-100">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <span className="font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-100 px-1.5 py-0.5 rounded mr-2 select-none">05</span>
            PAYMENT METHOD <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">{"\u6c7a\u6e08\u65b9\u6cd5"}</span>
          </CardTitle>
        </CardHeader>

        <CardContent className="p-6 space-y-4">
          {hasPaymentConflict ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4 text-xs font-medium text-rose-700">
              Your cart contains products with incompatible payment methods (Card-only and COD-only). Please checkout these items separately.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-600">
                <span>
                  {allowedPaymentMethods.length === 1
                    ? allowedPaymentMethods[0] === "card"
                      ? "Items in your cart only support Credit / Debit Card payment."
                      : "Items in your cart only support Cash on Delivery (COD)."
                    : "All items in your cart support Card and Cash on Delivery (COD)."}
                </span>
                <Badge variant="outline" className="ml-2 shrink-0 bg-white text-[10px] font-bold uppercase">
                  {allowedPaymentMethods.length === 1
                    ? `${allowedPaymentMethods[0]} Only`
                    : "Card / COD"}
                </Badge>
              </div>

              <RadioGroup
                value={effectivePaymentMethod}
                onValueChange={(value) =>
                  setValue("paymentMethod", value as "card" | "cod", { shouldValidate: true })
                }
                className="space-y-3"
              >
                {allowedPaymentMethods.includes("card") && (
                  <div className={cn(
                    "flex items-center space-x-3 rounded-xl border p-4 transition-all shadow-sm bg-white cursor-pointer",
                    effectivePaymentMethod === "card" ? "border-slate-400 bg-slate-50/20" : "border-slate-200 hover:bg-red-50/20"
                  )}>
                    <RadioGroupItem
                      value="card"
                      id="card"
                      className="text-slate-900 border-slate-300 focus:ring-slate-400"
                    />
                    <Label htmlFor="card" className="flex flex-1 cursor-pointer items-center gap-3.5 select-none">
                      <div className="bg-slate-100 text-slate-600 p-2 rounded-xl shrink-0">
                        <CreditCard className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-bold text-sm text-slate-900">Credit / Debit Card</p>
                        <p className="text-xs text-slate-400 font-medium mt-0.5">Pay securely with saved card or gateway</p>
                      </div>
                    </Label>
                  </div>
                )}

                {allowedPaymentMethods.includes("cod") && (
                  <div className={cn(
                    "flex items-center space-x-3 rounded-xl border p-4 transition-all shadow-sm bg-white cursor-pointer",
                    effectivePaymentMethod === "cod" ? "border-slate-400 bg-slate-50/20" : "border-slate-200 hover:bg-red-50/20"
                  )}>
                    <RadioGroupItem
                      value="cod"
                      id="cod"
                      className="text-slate-900 border-slate-300 focus:ring-slate-400"
                    />
                    <Label htmlFor="cod" className="flex flex-1 cursor-pointer items-center gap-3.5 select-none">
                      <div className="bg-slate-100 text-slate-600 p-2 rounded-xl shrink-0">
                        <Banknote className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-bold text-sm text-slate-900">Cash on Delivery (COD)</p>
                        <p className="text-xs text-slate-400 font-medium mt-0.5">Pay when your order arrives</p>
                      </div>
                    </Label>
                  </div>
                )}
              </RadioGroup>
            </>
          )}

          {!hasPaymentConflict && effectivePaymentMethod === "card" && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Saved Cards
                </span>
                <Link
                  href="/account?tab=payments"
                  className="text-[11px] font-bold text-red-600 hover:underline inline-flex items-center gap-1"
                >
                  Manage Cards <ExternalLink className="h-3 w-3" />
                </Link>
              </div>

              {isLoadingCards ? (
                <p className="text-xs text-slate-400">Loading saved payment methods...</p>
              ) : savedCards.length > 0 ? (
                <Select value={selectedCardId} onValueChange={setSelectedCardId}>
                  <SelectTrigger className="bg-white rounded-xl border-slate-200 h-10 text-xs font-mono">
                    <SelectValue placeholder="Choose a saved card" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-slate-200">
                    {savedCards.map((card) => (
                      <SelectItem key={card.id} value={card.id} className="text-xs font-mono">
                        <span className="uppercase font-bold">
                          {card.card_brand || "CARD"}
                        </span>{" "}
                        {card.card_number}
                        {card.is_default ? " (Default)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>No saved cards yet. You can still pay via Card Checkout.</span>
                  <Badge variant="outline" className="text-[10px] shrink-0">Gateway Ready</Badge>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 6. ORDER NOTES */}
      <Card className="relative border-slate-200/75 shadow-sm rounded-2xl bg-white/95 overflow-hidden">
        <span aria-hidden="true" className="pointer-events-none select-none absolute bottom-2 right-2 h-2 w-2 border-b-[1.5px] border-r-[1.5px] border-slate-300/75" />
        <CardHeader className="pb-4 bg-slate-50/30 border-b border-slate-100">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <span className="font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-100 px-1.5 py-0.5 rounded mr-2 select-none">06</span>
            ORDER NOTES (OPTIONAL) <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">{"\u6ce8\u6587\u5099\u8003"}</span>
          </CardTitle>
        </CardHeader>

        <CardContent className="p-6">
          <div className="space-y-1.5">
            <Label htmlFor="notes" className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Special Instructions
            </Label>
            <Textarea
              id="notes"
              {...register("notes")}
              placeholder="Add any special instructions for your order (e.g., delivery preferences, gift message, etc.)"
              className="bg-white border-slate-200 text-slate-800 text-sm rounded-xl p-4 resize-none shadow-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400"
              rows={3}
              maxLength={500}
            />
            {errors.notes && (
              <p className="text-[11px] font-medium text-red-500 pl-1">{errors.notes.message}</p>
            )}
            <p className="text-[11px] font-medium text-slate-400 pl-1">
              {(notes || "").length}/500 characters
            </p>
          </div>
        </CardContent>
      </Card>

      <Separator className="bg-slate-100" />

      {/* SUBMIT */}
      <Button
        type="submit"
        size="lg"
        className="bg-slate-900 text-white hover:bg-slate-800 h-12 w-full text-xs font-bold uppercase tracking-wider rounded-full shadow-md transition-all active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none"
        disabled={isSubmitting || !isFormValid}
      >
        {isSubmitting ? (
          <div className="flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 text-white animate-spin" />
            <span>Preparing your shipment...</span>
          </div>
        ) : (
          "Place Order"
        )}
      </Button>

      {!isFormValid && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs text-red-700 space-y-1.5"
        >
          <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            <span>Incomplete Checkout Information</span>
          </div>
          <p className="text-[11px] font-medium text-red-700">
            Please complete the following required details before placing your order:
          </p>
          <ul className="list-disc pl-5 space-y-0.5 text-[11px] font-semibold text-red-800">
            {missingFields.map((field) => (
              <li key={field}>{field}</li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}