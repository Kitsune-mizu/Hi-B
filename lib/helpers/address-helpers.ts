/**
 * Address validation and formatting helpers
 */
export interface AddressValidationResult {
  isValid: boolean;
  errors?: string[];
  normalized?: {
    street: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  };
}

/**
 * Validate address format
 */
export function validateAddress(address: {
  street?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  phone?: string;
}): AddressValidationResult {
  const errors: string[] = [];

  if (!address.street || address.street.trim().length < 5) {
    errors.push("Street address must be at least 5 characters");
  }

  if (!address.city || address.city.trim().length < 2) {
    errors.push("City is required");
  }

  if (!address.state || address.state.trim().length < 2) {
    errors.push("State/Province is required");
  }

  // FIX: Menggunakan format 5 digit pas untuk Indonesia
  const zipRegex = /^\d{5}$/;
  if (!address.zip || !zipRegex.test(address.zip)) {
    errors.push("Postal code must be exactly 5 digits");
  }

  if (!address.country || address.country.trim().length < 2) {
    errors.push("Country is required");
  }

  if (address.phone) {
    const phoneRegex = /^[\d\s\-\(\)\.+]+$/;
    if (
      !phoneRegex.test(address.phone) ||
      address.phone.replace(/\D/g, "").length < 10
    ) {
      errors.push("Phone number must be valid");
    }
  }

  if (errors.length > 0) {
    return {
      isValid: false,
      errors,
    };
  }

  return {
    isValid: true,
    normalized: {
      street: address.street?.trim() || "",
      city: address.city?.trim() || "",
      state: address.state?.trim() || "",
      zip: address.zip?.trim() || "",
      country: address.country?.trim() || "",
    },
  };
}

export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function validatePhone(phone: string): boolean {
  const phoneRegex = /^[\d\s\-\(\)\.+]+$/;
  const digitsOnly = phone.replace(/\D/g, "");
  return (
    phoneRegex.test(phone) && digitsOnly.length >= 10 && digitsOnly.length <= 15
  );
}

export function validateName(name: string): boolean {
  return name.trim().length >= 2 && name.trim().length <= 100;
}

export const SUPPORTED_COUNTRIES = [
  { code: "ID", name: "Indonesia" },
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "MX", name: "Mexico" },
  { code: "GB", name: "United Kingdom" },
  { code: "JP", name: "Japan" },
  { code: "AU", name: "Australia" },
];

export const INDONESIAN_PROVINCES = [
  { code: "ACE", name: "Aceh" },
  { code: "SUMUT", name: "Sumatera Utara" },
  { code: "SUMBAR", name: "Sumatera Barat" },
  { code: "RIAU", name: "Riau" },
  { code: "KEPRI", name: "Kepulauan Riau" },
  { code: "JAMBI", name: "Jambi" },
  { code: "SUMSEL", name: "Sumatera Selatan" },
  { code: "BABEL", name: "Kepulauan Bangka Belitung" },
  { code: "BENGKULU", name: "Bengkulu" },
  { code: "LAMPUNG", name: "Lampung" },
  { code: "DKI", name: "DKI Jakarta" },
  { code: "JABAR", name: "Jawa Barat" },
  { code: "JATENG", name: "Jawa Tengah" },
  { code: "DIY", name: "DI Yogyakarta" },
  { code: "JATIM", name: "Jawa Timur" },
  { code: "BANTEN", name: "Banten" },
  { code: "BALI", name: "Bali" },
  { code: "NTB", name: "Nusa Tenggara Barat" },
  { code: "NTT", name: "Nusa Tenggara Timur" },
  { code: "KALBAR", name: "Kalimantan Barat" },
  { code: "KALTENG", name: "Kalimantan Tengah" },
  { code: "KALSEL", name: "Kalimantan Selatan" },
  { code: "KALTARA", name: "Kalimantan Utara" },
  { code: "SULAWESIUTARA", name: "Sulawesi Utara" },
  { code: "SULAWESITENGAH", name: "Sulawesi Tengah" },
  { code: "SULAWESISELATAN", name: "Sulawesi Selatan" },
  { code: "SULAWESITENGGARA", name: "Sulawesi Tenggara" },
  { code: "GORONTALO", name: "Gorontalo" },
  { code: "SULBAR", name: "Sulawesi Barat" },
  { code: "MALUKU", name: "Maluku" },
  { code: "MALUT", name: "Maluku Utara" },
  { code: "PAPUA", name: "Papua" },
  { code: "PAPUABARAT", name: "Papua Barat" },
  { code: "PAPUASELATAN", name: "Papua Selatan" },
  { code: "PAPUATENGAH", name: "Papua Tengah" },
  { code: "PAPUAPEGUNUNGAN", name: "Papua Pegunungan" },
];

export const US_STATES = [
  { code: "AL", name: "Alabama" },
  { code: "AK", name: "Alaska" },
  { code: "AZ", name: "Arizona" },
  { code: "AR", name: "Arkansas" },
  { code: "CA", name: "California" },
  { code: "CO", name: "Colorado" },
  { code: "CT", name: "Connecticut" },
  { code: "DE", name: "Delaware" },
  { code: "FL", name: "Florida" },
  { code: "GA", name: "Georgia" },
  { code: "HI", name: "Hawaii" },
  { code: "ID", name: "Idaho" },
  { code: "IL", name: "Illinois" },
  { code: "IN", name: "Indiana" },
  { code: "IA", name: "Iowa" },
  { code: "KS", name: "Kansas" },
  { code: "KY", name: "Kentucky" },
  { code: "LA", name: "Louisiana" },
  { code: "ME", name: "Maine" },
  { code: "MD", name: "Maryland" },
  { code: "MA", name: "Massachusetts" },
  { code: "MI", name: "Michigan" },
  { code: "MN", name: "Minnesota" },
  { code: "MS", name: "Mississippi" },
  { code: "MO", name: "Missouri" },
  { code: "MT", name: "Montana" },
  { code: "NE", name: "Nebraska" },
  { code: "NV", name: "Nevada" },
  { code: "NH", name: "New Hampshire" },
  { code: "NJ", name: "New Jersey" },
  { code: "NM", name: "New Mexico" },
  { code: "NY", name: "New York" },
  { code: "NC", name: "North Carolina" },
  { code: "ND", name: "North Dakota" },
  { code: "OH", name: "Ohio" },
  { code: "OK", name: "Oklahoma" },
  { code: "OR", name: "Oregon" },
  { code: "PA", name: "Pennsylvania" },
  { code: "RI", name: "Rhode Island" },
  { code: "SC", name: "South Carolina" },
  { code: "SD", name: "South Dakota" },
  { code: "TN", name: "Tennessee" },
  { code: "TX", name: "Texas" },
  { code: "UT", name: "Utah" },
  { code: "VT", name: "Vermont" },
  { code: "VA", name: "Virginia" },
  { code: "WA", name: "Washington" },
  { code: "WV", name: "West Virginia" },
  { code: "WI", name: "Wisconsin" },
  { code: "WY", name: "Wyoming" },
];