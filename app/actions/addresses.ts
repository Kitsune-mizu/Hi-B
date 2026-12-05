"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import {
  addressToStoredValue,
  formatAddress,
  getLegacyAddress,
  parseAddressEntry,
  type AddressRecord,
} from "@/lib/account/address-utils";

type AddressInput = Omit<AddressRecord, "id" | "isLegacy"> & {
  id?: string;
};

function cleanAddress(input: AddressInput): AddressRecord {
  const cleanText = (value: unknown, maxLength: number) =>
    typeof value === "string" ? value.trim().slice(0, maxLength) : "";

  return {
    id: cleanText(input.id, 64),
    label: cleanText(input.label, 40) || "Address",
    recipientName: cleanText(input.recipientName, 100),
    recipientPhone: cleanText(input.recipientPhone, 25),
    street: cleanText(input.street, 300),
    subdistrict: cleanText(input.subdistrict, 100),
    district: cleanText(input.district, 100),
    city: cleanText(input.city, 100),
    province: cleanText(input.province, 100),
    postalCode: cleanText(input.postalCode, 20),
    country: cleanText(input.country, 100),
    isDefault: input.isDefault === true,
  };
}

async function getAddressRows(supabase: SupabaseClient, userId: string) {
  return supabase
    .from("user_profile_entries")
    .select("id, entry_value, label, is_primary, created_at")
    .eq("user_id", userId)
    .eq("entry_type", "address")
    .order("created_at", { ascending: true });
}

async function syncPrimaryAddress(supabase: SupabaseClient, userId: string) {
  const { data: primaryRows, error: readError } = await supabase
    .from("user_profile_entries")
    .select("id, entry_value, label, is_primary")
    .eq("user_id", userId)
    .eq("entry_type", "address")
    .eq("is_primary", true)
    .limit(1);

  if (readError) return readError;

  const primary = primaryRows?.[0]
    ? parseAddressEntry(primaryRows[0])
    : null;

  const { error } = await supabase
    .from("users")
    .update({
      address: primary ? formatAddress(primary) || null : null,
      country: primary?.country || null,
      province: primary?.province || null,
      city: primary?.city || null,
      district: primary?.district || null,
      subdistrict: primary?.subdistrict || null,
      street: primary?.street || null,
      postal_code: primary?.postalCode || null,
    })
    .eq("id", userId);

  return error;
}

async function preserveLegacyAddress(supabase: SupabaseClient, userId: string) {
  const { data: rows, error: rowsError } = await getAddressRows(supabase, userId);
  if (rowsError || (rows && rows.length > 0)) return rowsError;

  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("name, phone, address, street, subdistrict, district, city, province, postal_code, country")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) return profileError;

  const legacy = getLegacyAddress(profile);
  if (!legacy) return null;

  const { error } = await supabase.from("user_profile_entries").insert({
    user_id: userId,
    entry_type: "address",
    entry_value: addressToStoredValue(legacy),
    label: legacy.label,
    is_primary: true,
  });

  return error;
}

export async function saveAddressAction(input: AddressInput) {
  if (!input || typeof input !== "object") {
    return { error: "Invalid address information." };
  }

  const auth = await getAuthenticatedUserSession();
  if (!auth.ok) return { error: "Not authenticated." };

  const address = cleanAddress(input);

  if (!address.recipientName || !address.recipientPhone || !address.street || !address.city || !address.country) {
    return { error: "Recipient name, phone, street, city, and country are required." };
  }

  const phoneDigits = address.recipientPhone.replace(/\D/g, "");
  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    return { error: "Enter a valid recipient phone number." };
  }

  const { supabase, user } = auth;
  let { data: rows, error: rowsError } = await getAddressRows(supabase, user.id);
  if (rowsError) return { error: "Could not load saved addresses." };

  if (address.id === "legacy" && rows?.length) {
    return { error: "The legacy address has already been converted. Refresh and try again." };
  }

  if (!address.id && (!rows || rows.length === 0)) {
    const preserveError = await preserveLegacyAddress(supabase, user.id);
    if (preserveError) return { error: "Could not preserve your existing shipping address." };
    const refreshed = await getAddressRows(supabase, user.id);
    rows = refreshed.data || [];
    rowsError = refreshed.error;
    if (rowsError) return { error: "Could not load saved addresses." };
  }

  const existing = address.id && address.id !== "legacy"
    ? (rows || []).find((row) => row.id === address.id)
    : null;

  if (address.id && address.id !== "legacy" && !existing) {
    return { error: "Address not found or access denied." };
  }

  const { data: savedAddressId, error: saveError } = await supabase.rpc(
    "save_profile_address",
    {
      p_address_id: existing?.id ?? null,
      p_entry_value: addressToStoredValue(address),
      p_label: address.label,
      p_is_primary: address.isDefault || Boolean(existing?.is_primary),
    },
  );

  if (saveError || !savedAddressId) {
    return { error: "Could not save this address." };
  }

  const syncError = await syncPrimaryAddress(supabase, user.id);
  if (syncError) return { error: "Address saved, but the checkout address could not be synchronized." };

  revalidatePath("/account");
  revalidatePath("/account/addresses");
  revalidatePath("/checkout");
  return { success: true };
}

export async function setDefaultAddressAction(addressId: string) {
  const auth = await getAuthenticatedUserSession();
  if (!auth.ok) return { error: "Not authenticated." };
  if (
    typeof addressId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(addressId)
  ) {
    return { error: "Address not found." };
  }

  const { supabase, user } = auth;
  const { error } = await supabase.rpc("set_primary_profile_address", {
    p_address_id: addressId,
  });

  if (error) return { error: "Could not set the default address." };

  const syncError = await syncPrimaryAddress(supabase, user.id);
  if (syncError) return { error: "Default changed, but checkout synchronization failed." };

  revalidatePath("/account");
  revalidatePath("/account/addresses");
  revalidatePath("/checkout");
  return { success: true };
}

export async function deleteAddressAction(addressId: string) {
  const auth = await getAuthenticatedUserSession();
  if (!auth.ok) return { error: "Not authenticated." };
  if (
    typeof addressId !== "string" ||
    (addressId !== "legacy" &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(addressId))
  ) {
    return { error: "Address not found." };
  }

  const { supabase, user } = auth;

  if (addressId === "legacy") {
    const { data: rows, error: rowsError } = await getAddressRows(supabase, user.id);
    if (rowsError) return { error: "Could not load saved addresses." };
    if (rows?.length) return { error: "This address has changed. Refresh the page." };

    const { error } = await supabase
      .from("users")
      .update({
        address: null,
        country: null,
        province: null,
        city: null,
        district: null,
        subdistrict: null,
        street: null,
        postal_code: null,
      })
      .eq("id", user.id);

    if (error) return { error: "Could not delete this address." };
  } else {
    const { error } = await supabase.rpc("delete_profile_address", {
      p_address_id: addressId,
    });

    if (error) return { error: "Could not delete this address." };
  }

  const syncError = await syncPrimaryAddress(supabase, user.id);
  if (syncError) return { error: "Address deleted, but checkout synchronization failed." };

  revalidatePath("/account");
  revalidatePath("/account/addresses");
  revalidatePath("/checkout");
  return { success: true };
}
