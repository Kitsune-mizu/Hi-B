"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SUPPORTED_COUNTRIES,
  INDONESIAN_PROVINCES,
  US_STATES,
} from "@/lib/helpers/address-helpers";
import { saveAddressAction } from "@/app/actions/addresses";
import { maskPhone } from "@/lib/account/mask-contact";
import type { AddressRecord } from "@/lib/account/address-utils";

interface AddressFormProps {
  initialAddress?: AddressRecord | null;
  mode: "create" | "edit";
}

type FieldName =
  | "label"
  | "recipientName"
  | "recipientPhone"
  | "street"
  | "subdistrict"
  | "district"
  | "city"
  | "province"
  | "postalCode"
  | "country";

const emptyAddress: AddressRecord = {
  id: "",
  label: "Home",
  recipientName: "",
  recipientPhone: "",
  street: "",
  subdistrict: "",
  district: "",
  city: "",
  province: "",
  postalCode: "",
  country: "Indonesia",
  isDefault: false,
};

export function AddressForm({ initialAddress, mode }: AddressFormProps) {
  const router = useRouter();
  const originalPhone = initialAddress?.recipientPhone ?? "";
  const maskedOriginalPhone = originalPhone ? maskPhone(originalPhone) : "";
  const [address, setAddress] = useState<AddressRecord>(() => ({
    ...(initialAddress || emptyAddress),
    recipientPhone:
      mode === "edit" && originalPhone
        ? maskedOriginalPhone
        : (initialAddress?.recipientPhone ?? ""),
  }));
  const [isPhoneEditing, setIsPhoneEditing] = useState(
    mode === "create" || !originalPhone,
  );
  const [isDefault, setIsDefault] = useState(initialAddress?.isDefault ?? false);
  const [isSaving, setIsSaving] = useState(false);

  const updateField = (field: FieldName, value: string) => {
    setAddress((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);

    const resolvedPhone = isPhoneEditing ? address.recipientPhone : originalPhone;

    try {
      const result = await saveAddressAction({
        ...address,
        recipientPhone: resolvedPhone,
        isDefault,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(mode === "create" ? "Address added." : "Address updated.");
      router.push("/account/addresses");
      router.refresh();
    } catch {
      toast.error("Could not save this address.");
    } finally {
      setIsSaving(false);
    }
  };

  const labelClass =
    "text-[11px] font-bold uppercase tracking-wider text-slate-600";
  const fieldClass = "h-11 rounded-xl border-slate-200 focus-visible:ring-slate-950";
  const field = (
    name: FieldName,
    label: string,
    placeholder: string,
    options: { required?: boolean; maxLength?: number; type?: string } = {},
  ) => (
    <div className="space-y-2">
      <Label htmlFor={"address-" + name} className={labelClass}>
        {label}
      </Label>
      <Input
        id={"address-" + name}
        type={options.type || "text"}
        value={address[name]}
        onChange={(event) => updateField(name, event.target.value)}
        placeholder={placeholder}
        required={options.required}
        maxLength={options.maxLength}
        className={fieldClass}
      />
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        {field("label", "Address Label", "Home, Office, etc.", { required: true, maxLength: 40 })}
        {field("recipientName", "Recipient Name", "Full recipient name", { required: true, maxLength: 100 })}
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="address-recipientPhone" className={labelClass}>
            Recipient Phone
          </Label>
          <Input
            id="address-recipientPhone"
            type="tel"
            value={address.recipientPhone}
            onFocus={() => {
              if (!isPhoneEditing && originalPhone) {
                setIsPhoneEditing(true);
                updateField("recipientPhone", "");
              }
            }}
            onBlur={() => {
              if (mode === "edit" && originalPhone && !address.recipientPhone.trim()) {
                setIsPhoneEditing(false);
                updateField("recipientPhone", maskedOriginalPhone);
              }
            }}
            onChange={(event) => {
              if (!isPhoneEditing) setIsPhoneEditing(true);
              updateField("recipientPhone", event.target.value);
            }}
            placeholder={maskedOriginalPhone || "+62 812 3456 7890"}
            required={isPhoneEditing}
            maxLength={25}
            className={`${fieldClass} font-mono`}
          />
        </div>
      </div>

      <div className="space-y-4 border-t border-slate-100 pt-5">
        <div className="flex items-center gap-1.5">
          <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
          <h3 className="flex flex-wrap items-center text-xs font-black uppercase tracking-tight text-slate-900">
            SHIPPING ADDRESS
            <span className="mx-1.5 font-bold normal-case text-red-600">/</span>
            <span className="font-bold normal-case text-slate-500">配送先詳細</span>
          </h3>
        </div>
        {field("street", "Street Address", "Street, building, house number", { required: true, maxLength: 300 })}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("subdistrict", "Subdistrict / Village", "Subdistrict", { maxLength: 100 })}
          {field("district", "District", "District", { maxLength: 100 })}
          {field("city", "City", "City", { required: true, maxLength: 100 })}
          {address.country === "Indonesia" || address.country === "United States" ? (
            <div className="space-y-2">
              <Label htmlFor="address-province" className={labelClass}>
                Province / State
              </Label>
              <Select
                value={address.province}
                onValueChange={(value) => updateField("province", value)}
              >
                <SelectTrigger id="address-province" className={fieldClass}>
                  <SelectValue placeholder="Select province or state" />
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {address.country === "Indonesia"
                    ? INDONESIAN_PROVINCES.map((province) => (
                        <SelectItem key={province.code} value={province.name}>
                          {province.name}
                        </SelectItem>
                      ))
                    : US_STATES.map((state) => (
                        <SelectItem key={state.code} value={state.name}>
                          {state.name}
                        </SelectItem>
                      ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            field("province", "Province / State / Prefecture", "Province or state", { maxLength: 100 })
          )}
          {field("postalCode", "Postal Code", "Postal code", { maxLength: 20 })}
          <div className="space-y-2">
            <Label htmlFor="address-country" className={labelClass}>
              Country
            </Label>
            <Select
              value={address.country}
              onValueChange={(value) => updateField("country", value)}
            >
              <SelectTrigger id="address-country" className={fieldClass}>
                <SelectValue placeholder="Select country" />
              </SelectTrigger>
              <SelectContent>
                {SUPPORTED_COUNTRIES.map((country) => (
                  <SelectItem key={country.code} value={country.name}>
                    {country.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-sm text-slate-700 transition-colors hover:border-slate-300">
        <Checkbox
          checked={isDefault}
          onCheckedChange={(checked) => setIsDefault(checked === true)}
          className="mt-0.5"
        />
        <span>
          <span className="block text-xs font-bold uppercase tracking-wider text-slate-900">
            Set as default address
          </span>
          <span className="mt-0.5 block text-xs text-slate-500">
            Use this address as the default shipping address for checkout.
          </span>
        </span>
      </label>

      <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end sm:gap-3">
        <Button
          asChild
          type="button"
          variant="outline"
          className="h-10 w-full rounded-full border-slate-200 bg-white px-6 text-xs font-bold uppercase tracking-wider text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 sm:w-auto"
        >
          <Link href="/account/addresses">
            <ArrowLeft className="mr-2 h-3.5 w-3.5" /> Cancel
          </Link>
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="h-10 w-full rounded-full bg-slate-950 px-7 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-800 hover:text-white sm:w-auto"
        >
          {isSaving ? "Saving..." : "Save Address"}
        </Button>
      </div>
    </form>
  );
}