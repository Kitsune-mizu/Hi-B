"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import {
  deleteAddressAction,
  setDefaultAddressAction,
} from "@/app/actions/addresses";
import { formatAddress, type AddressRecord } from "@/lib/account/address-utils";
import { maskPhone } from "@/lib/account/mask-contact";
import { cn } from "@/lib/utils";

interface AddressesListProps {
  addresses: AddressRecord[];
}

export function AddressesList({ addresses }: AddressesListProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [addressToDelete, setAddressToDelete] = useState<AddressRecord | null>(null);

  const confirmDelete = async () => {
    if (!addressToDelete) return;
    const target = addressToDelete;
    setAddressToDelete(null);
    setBusyId(target.id);

    try {
      const result = await deleteAddressAction(target.id);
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
    <div className="space-y-5">
      <AlertDialog
        open={Boolean(addressToDelete)}
        onOpenChange={(open) => {
          if (!open) setAddressToDelete(null);
        }}
      >
        <AlertDialogContent className="max-w-md w-full bg-white rounded-2xl border border-slate-200/80 shadow-xl p-6">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-sm font-black uppercase tracking-tight text-slate-950 flex items-center">
              DELETE ADDRESS
              <span className="mx-1.5 font-bold normal-case text-red-600">/</span>
              <span className="font-bold normal-case text-slate-500">住所削除</span>
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-500 leading-relaxed">
              Are you sure you want to remove{" "}
              <span className="font-semibold text-slate-800">
                {addressToDelete?.label}
              </span>{" "}
              from your saved shipping addresses?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 pt-2">
            <AlertDialogCancel className="h-9 rounded-full border-slate-200 bg-white px-4 text-xs font-bold uppercase tracking-wider text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void confirmDelete()}
              className="h-9 rounded-full bg-red-600 px-4 text-xs font-bold uppercase tracking-wider text-white hover:bg-red-700 hover:text-white"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex flex-wrap items-center text-xs font-black uppercase tracking-tight text-slate-900">
            <MapPin className="mr-1.5 h-4 w-4 shrink-0 text-slate-400" />
            SAVED ADDRESSES
            <span className="mx-1.5 font-bold normal-case text-red-600">/</span>
            <span className="font-bold normal-case text-slate-500">登録済み住所</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {addresses.length} address{addresses.length === 1 ? "" : "es"} saved to your account.
          </p>
        </div>
        <Button
          asChild
          className="h-10 w-full rounded-full bg-slate-950 px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-800 hover:text-white sm:h-9 sm:w-auto"
        >
          <Link href="/account/addresses/new">
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Address
          </Link>
        </Button>
      </div>

      {addresses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-14 text-center">
          <MapPin className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-bold uppercase tracking-wide text-slate-900">
            No Shipping Address Yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Add an address for a faster checkout experience.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {addresses.map((address) => (
            <article
              key={address.id}
              className={cn(
                "rounded-2xl border bg-white p-4 transition-all sm:p-5",
                address.isDefault
                  ? "border-slate-300 border-l-4 border-l-red-600 shadow-2xs"
                  : "border-slate-200/80 hover:border-slate-300"
              )}
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-950">
                      {address.label}
                    </h3>
                    {address.isDefault && (
                      <span className="inline-flex items-center gap-1 rounded bg-[#FFE600] px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-wider text-slate-950">
                        <Star className="h-2.5 w-2.5 fill-current" /> Default
                      </span>
                    )}
                    {address.isLegacy && (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-500">
                        Primary Record
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-bold text-slate-900">
                    {address.recipientName || "Recipient not set"}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-slate-500">
                    {address.recipientPhone ? maskPhone(address.recipientPhone) : "Phone not set"}
                  </p>
                  <p className="mt-2.5 whitespace-pre-line text-xs leading-relaxed text-slate-600 sm:text-sm">
                    {formatAddress(address)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 sm:shrink-0 sm:border-t-0 sm:pt-0">
                  {!address.isDefault && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyId === address.id || address.isLegacy}
                      onClick={() => void handleDefault(address)}
                      className="h-8 rounded-full border-slate-200 bg-white px-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950"
                    >
                      Set Default
                    </Button>
                  )}
                  <Button
                    asChild
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 rounded-full border-slate-200 bg-white px-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950"
                  >
                    <Link href={"/account/addresses/" + address.id + "/edit"}>
                      <Pencil className="mr-1.5 h-3 w-3" /> Edit
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyId === address.id}
                    onClick={() => setAddressToDelete(address)}
                    className="h-8 rounded-full border-slate-200 bg-white px-3.5 text-[11px] font-bold uppercase tracking-wider text-red-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="mr-1.5 h-3 w-3" /> Delete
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