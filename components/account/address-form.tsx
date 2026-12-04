"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Save } from "lucide-react";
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
  const [address, setAddress] = useState<AddressRecord>(
    initialAddress || emptyAddress,
  );
  const [isDefault, setIsDefault] = useState(initialAddress?.isDefault ?? false);
  const [isSaving, setIsSaving] = useState(false);

  const updateField = (field: FieldName, value: string) => {
    setAddress((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);

    try {
      const result = await saveAddressAction({
        ...address,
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

  const fieldClass = "h-11 rounded-xl border-slate-200";
  const field = (
    name: FieldName,
    label: string,
    placeholder: string,
    options: { required?: boolean; maxLength?: number; type?: string } = {},
  ) => (
    <div className="space-y-2">
      <Label htmlFor={"address-" + name}>{label}</Label>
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
        {field("recipientPhone", "Recipient Phone", "+62 812 3456 7890", { required: true, maxLength: 25, type: "tel" })}
      </div>

      <div className="space-y-4 border-t border-slate-100 pt-5">
        <h3 className="text-sm font-bold text-slate-900">Shipping Address</h3>
        {field("street", "Street Address", "Street, building, house number", { required: true, maxLength: 300 })}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("subdistrict", "Subdistrict / Village", "Subdistrict", { maxLength: 100 })}
          {field("district", "District", "District", { maxLength: 100 })}
          {field("city", "City", "City", { required: true, maxLength: 100 })}
          {address.country === "Indonesia" || address.country === "United States" ? (
            <div className="space-y-2">
              <Label htmlFor="address-province">Province / State</Label>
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
            <Label htmlFor="address-country">Country</Label>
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

      <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm text-slate-700">
        <Checkbox
          checked={isDefault}
          onCheckedChange={(checked) => setIsDefault(checked === true)}
          className="mt-0.5"
        />
        <span>
          <span className="block font-semibold text-slate-900">Set as default address</span>
          <span className="mt-0.5 block text-xs text-slate-500">
            Use this address as the default shipping address for checkout.
          </span>
        </span>
      </label>

      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
        <Button asChild type="button" variant="outline" className="rounded-xl">
          <Link href="/account/addresses">
            <ArrowLeft className="mr-2 h-4 w-4" /> Cancel
          </Link>
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="rounded-xl bg-slate-950 text-white hover:bg-slate-800"
        >
          <Save className="mr-2 h-4 w-4" />
          {isSaving ? "Saving..." : "Save Address"}
        </Button>
      </div>
    </form>
  );
}
