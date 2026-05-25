"use client";

import { useState, useEffect } from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Phone, MapPin, User as UserIcon } from "lucide-react";
import { formatPhoneByCountry } from "@/lib/helpers/phone-formatter";
import type { ProfileEntry } from "@/lib/database-types";

interface CheckoutInfoDisplayProps {
  profileEntries: ProfileEntry[];
  selectedPhoneId?: string;
  selectedAddressId?: string;
  selectedNameId?: string;
  onPhoneChange?: (id: string) => void;
  onAddressChange?: (id: string) => void;
  onNameChange?: (id: string) => void;
  userEmail: string;
}

export function CheckoutInfoDisplay({
  profileEntries,
  selectedPhoneId,
  selectedAddressId,
  selectedNameId,
  onPhoneChange,
  onAddressChange,
  onNameChange,
  userEmail,
}: CheckoutInfoDisplayProps) {
  // Group entries by type
  const phoneEntries = profileEntries.filter((e) => e.entry_type === "phone");
  const addressEntries = profileEntries.filter(
    (e) => e.entry_type === "address"
  );
  const nameEntries = profileEntries.filter((e) => e.entry_type === "name");

  // Get primary entries as fallback
  const primaryPhone = phoneEntries.find((e) => e.is_primary);
  const primaryAddress = addressEntries.find((e) => e.is_primary);
  const primaryName = nameEntries.find((e) => e.is_primary);

  // Set initial selections if not provided
  const [selected, setSelected] = useState({
    phone: selectedPhoneId || primaryPhone?.id || phoneEntries[0]?.id || "",
    address:
      selectedAddressId || primaryAddress?.id || addressEntries[0]?.id || "",
    name: selectedNameId || primaryName?.id || nameEntries[0]?.id || "",
  });

  // Get currently selected entries
  const selectedPhoneEntry = phoneEntries.find(
    (e) => e.id === selected.phone
  );
  const selectedAddressEntry = addressEntries.find(
    (e) => e.id === selected.address
  );
  const selectedNameEntry = nameEntries.find((e) => e.id === selected.name);

  const handlePhoneChange = (id: string) => {
    setSelected((prev) => ({ ...prev, phone: id }));
    onPhoneChange?.(id);
  };

  const handleAddressChange = (id: string) => {
    setSelected((prev) => ({ ...prev, address: id }));
    onAddressChange?.(id);
  };

  const handleNameChange = (id: string) => {
    setSelected((prev) => ({ ...prev, name: id }));
    onNameChange?.(id);
  };

  return (
    <>
      {/* CONTACT INFORMATION */}
      <Card className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-black text-slate-900 tracking-tight flex items-center">
            <span className="text-red-600 mr-2 select-none">|</span>
            Contact Information
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* NAME SELECTOR */}
          {nameEntries.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                <UserIcon className="w-4 h-4" />
                Full Name
              </Label>
              {nameEntries.length > 1 ? (
                <Select value={selected.name} onValueChange={handleNameChange}>
                  <SelectTrigger className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {nameEntries.map((entry) => (
                      <SelectItem key={entry.id} value={entry.id}>
                        {entry.entry_value}
                        {entry.label ? ` (${entry.label})` : ""}
                        {entry.is_primary ? " • Primary" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="h-10 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-sm p-2.5 flex items-center">
                  {selectedNameEntry?.entry_value}
                  {selectedNameEntry?.label && ` (${selectedNameEntry.label})`}
                </div>
              )}
            </div>
          )}

          {/* EMAIL DISPLAY */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Email Address
            </Label>
            <div className="h-10 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-sm p-2.5 flex items-center">
              {userEmail}
            </div>
          </div>

          {/* PHONE SELECTOR */}
          {phoneEntries.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                <Phone className="w-4 h-4" />
                Phone Number
              </Label>
              {phoneEntries.length > 1 ? (
                <Select value={selected.phone} onValueChange={handlePhoneChange}>
                  <SelectTrigger className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {phoneEntries.map((entry) => {
                      const formatted = formatPhoneByCountry(
                        entry.entry_value,
                        "ID"
                      );
                      return (
                        <SelectItem key={entry.id} value={entry.id}>
                          {formatted}
                          {entry.label ? ` (${entry.label})` : ""}
                          {entry.is_primary ? " • Primary" : ""}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              ) : (
                <div className="h-10 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-sm p-2.5 flex items-center">
                  {selectedPhoneEntry
                    ? formatPhoneByCountry(
                        selectedPhoneEntry.entry_value,
                        "ID"
                      )
                    : "No phone number"}
                  {selectedPhoneEntry?.label &&
                    ` (${selectedPhoneEntry.label})`}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* SHIPPING ADDRESS */}
      {addressEntries.length > 0 && (
        <Card className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-black text-slate-900 tracking-tight flex items-center">
              <span className="text-red-600 mr-2 select-none">|</span>
              Shipping Address
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-1.5">
            {addressEntries.length > 1 && (
              <div className="space-y-2 pb-4 border-b border-slate-100">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  Select Address
                </Label>
                <Select
                  value={selected.address}
                  onValueChange={handleAddressChange}
                >
                  <SelectTrigger className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {addressEntries.map((entry) => (
                      <SelectItem key={entry.id} value={entry.id}>
                        {entry.label || "Address"}
                        {entry.is_primary ? " • Primary" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
              <MapPin className="w-4 h-4" />
              Full Address
            </Label>
            <div className="bg-slate-50 text-slate-800 text-sm p-3 rounded-xl border border-slate-200 whitespace-pre-wrap">
              {selectedAddressEntry?.entry_value || "No address selected"}
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
}

/**
 * Export function to get selected profile entry values for checkout submission
 */
export function getCheckoutInfoFromEntries(
  profileEntries: ProfileEntry[],
  selectedIds: {
    phoneId?: string;
    addressId?: string;
    nameId?: string;
  }
) {
  const phoneEntries = profileEntries.filter((e) => e.entry_type === "phone");
  const addressEntries = profileEntries.filter(
    (e) => e.entry_type === "address"
  );
  const nameEntries = profileEntries.filter((e) => e.entry_type === "name");

  const primaryPhone = phoneEntries.find((e) => e.is_primary);
  const primaryAddress = addressEntries.find((e) => e.is_primary);
  const primaryName = nameEntries.find((e) => e.is_primary);

  const selectedPhone = phoneEntries.find(
    (e) => e.id === selectedIds.phoneId
  ) || (primaryPhone || phoneEntries[0]);
  const selectedAddress = addressEntries.find(
    (e) => e.id === selectedIds.addressId
  ) || (primaryAddress || addressEntries[0]);
  const selectedName = nameEntries.find((e) => e.id === selectedIds.nameId) || (primaryName || nameEntries[0]);

  return {
    phone: selectedPhone?.entry_value || "",
    address: selectedAddress?.entry_value || "",
    name: selectedName?.entry_value || "",
  };
}
