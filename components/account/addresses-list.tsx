"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  deleteAddressAction,
  setDefaultAddressAction,
} from "@/app/actions/addresses";
import { formatAddress, type AddressRecord } from "@/lib/account/address-utils";

interface AddressesListProps {
  addresses: AddressRecord[];
}

export function AddressesList({ addresses }: AddressesListProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleDelete = async (address: AddressRecord) => {
    if (!window.confirm("Delete the " + address.label + " address?")) return;

    setBusyId(address.id);
    try {
      const result = await deleteAddressAction(address.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Address deleted.");
      router.refresh();
    } catch {
      toast.error("Could not delete this address.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDefault = async (address: AddressRecord) => {
    setBusyId(address.id);
    try {
      const result = await setDefaultAddressAction(address.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Default address updated.");
      router.refresh();
    } catch {
      toast.error("Could not update the default address.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            Saved addresses
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {addresses.length} address{addresses.length === 1 ? "" : "es"} saved to your account.
          </p>
        </div>
        <Button asChild className="rounded-xl bg-slate-950 text-white hover:bg-slate-800">
          <Link href="/account/addresses/new">
            <Plus className="mr-2 h-4 w-4" /> Add Address
          </Link>
        </Button>
      </div>

      {addresses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-14 text-center">
          <MapPin className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-800">No shipping address yet</p>
          <p className="mt-1 text-xs text-slate-500">Add an address for a smoother checkout.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {addresses.map((address) => (
            <article
              key={address.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-950">
                      {address.label}
                    </h3>
                    {address.isDefault && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                        <Star className="h-3 w-3 fill-current" /> Default
                      </span>
                    )}
                    {address.isLegacy && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        Existing address
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-slate-800">
                    {address.recipientName || "Recipient not set"}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {address.recipientPhone || "Phone not set"}
                  </p>
                  <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600">
                    {formatAddress(address)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {!address.isDefault && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyId === address.id || address.isLegacy}
                      onClick={() => void handleDefault(address)}
                      className="rounded-lg"
                    >
                      Set Default
                    </Button>
                  )}
                  <Button asChild type="button" variant="outline" size="sm" className="rounded-lg">
                    <Link href={"/account/addresses/" + address.id + "/edit"}>
                      <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyId === address.id}
                    onClick={() => void handleDelete(address)}
                    className="rounded-lg text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Delete
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
