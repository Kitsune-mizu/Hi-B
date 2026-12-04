export interface AddressRecord {
  id: string;
  label: string;
  recipientName: string;
  recipientPhone: string;
  street: string;
  subdistrict: string;
  district: string;
  city: string;
  province: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
  isLegacy?: boolean;
}

export type LegacyAddressProfile = {
  name?: string | null;
  phone?: string | null;
  address?: string | null;
  street?: string | null;
  subdistrict?: string | null;
  district?: string | null;
  city?: string | null;
  province?: string | null;
  postal_code?: string | null;
  country?: string | null;
};

export type AddressEntryRow = {
  id: string;
  entry_value: string;
  label: string | null;
  is_primary: boolean;
};

const asText = (value: unknown): string =>
  typeof value === "string" ? value : "";

export function formatAddress(address: Partial<AddressRecord>): string {
  const locality = [address.subdistrict, address.district]
    .map((value) => value?.trim())
    .filter(Boolean)
    .join(", ");
  const cityRegion = [address.city, address.province]
    .map((value) => value?.trim())
    .filter(Boolean)
    .join(", ");
  const postalCountry = [address.postalCode, address.country]
    .map((value) => value?.trim())
    .filter(Boolean)
    .join(" ");

  return [
    address.street?.trim(),
    locality,
    cityRegion,
    postalCountry,
  ]
    .filter(Boolean)
    .join("\n");
}

export function parseAddressEntry(row: AddressEntryRow): AddressRecord {
  let value: Record<string, unknown> = {};

  try {
    const parsed: unknown = JSON.parse(row.entry_value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      value = parsed as Record<string, unknown>;
    } else {
      value = { street: row.entry_value };
    }
  } catch {
    value = { street: row.entry_value };
  }

  return {
    id: row.id,
    label: row.label || asText(value.label) || "Address",
    recipientName: asText(value.recipientName),
    recipientPhone: asText(value.recipientPhone),
    street: asText(value.street),
    subdistrict: asText(value.subdistrict),
    district: asText(value.district),
    city: asText(value.city),
    province: asText(value.province),
    postalCode: asText(value.postalCode),
    country: asText(value.country),
    isDefault: Boolean(row.is_primary),
  };
}

export function getLegacyAddress(
  profile: LegacyAddressProfile | null | undefined,
): AddressRecord | null {
  if (!profile) return null;

  const hasAddress = [
    profile.address,
    profile.street,
    profile.subdistrict,
    profile.district,
    profile.city,
    profile.province,
    profile.postal_code,
    profile.country,
  ].some((value) => Boolean(value?.trim()));

  if (!hasAddress) return null;

  return {
    id: "legacy",
    label: "Home",
    recipientName: profile.name?.trim() || "",
    recipientPhone: profile.phone?.trim() || "",
    street: profile.street?.trim() || profile.address?.trim() || "",
    subdistrict: profile.subdistrict?.trim() || "",
    district: profile.district?.trim() || "",
    city: profile.city?.trim() || "",
    province: profile.province?.trim() || "",
    postalCode: profile.postal_code?.trim() || "",
    country: profile.country?.trim() || "",
    isDefault: true,
    isLegacy: true,
  };
}

export function addressToStoredValue(address: AddressRecord): string {
  return JSON.stringify({
    recipientName: address.recipientName,
    recipientPhone: address.recipientPhone,
    street: address.street,
    subdistrict: address.subdistrict,
    district: address.district,
    city: address.city,
    province: address.province,
    postalCode: address.postalCode,
    country: address.country,
  });
}
