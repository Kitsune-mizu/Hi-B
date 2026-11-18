/**
 * International Phone Number Formatter
 * Utilities to format, validate, and normalize phone numbers.
 * Stores in E.164 format (e.g., +6285794571146)
 */

export interface CountryPhoneConfig {
  countryCode: string;
  countryName: string;
  phoneCode: string;
  prefix: string;
  minLength: number;
  maxLength: number;
  pattern: RegExp;
  format: (digits: string) => string;
}

export const COUNTRY_PHONE_CONFIGS: Record<string, CountryPhoneConfig> = {
  ID: {
    countryCode: "ID",
    countryName: "Indonesia",
    phoneCode: "+62",
    prefix: "62",
    minLength: 9,
    maxLength: 13,
    // FIX: Menggunakan 62 polos tanpa tanda + karena divalidasi setelah replace(/\D/g, "")
    pattern: /^(?:62|0)?8[1-9][0-9]{7,11}$/,
    format: (digits: string) => {
      let clean = digits.replace(/\D/g, "");

      if (clean.startsWith("62")) {
        clean = clean.slice(2);
      }
      if (clean.startsWith("0")) {
        clean = clean.slice(1);
      }

      if (clean.startsWith("8")) {
        if (clean.length <= 3) {
          return `+62 ${clean}`;
        }
        if (clean.length <= 7) {
          return `+62 ${clean.slice(0, 3)}-${clean.slice(3)}`;
        }
        return `+62 ${clean.slice(0, 3)}-${clean.slice(3, 7)}-${clean.slice(7, 11)}`;
      }

      return clean ? `+62 ${clean}` : "";
    },
  },
  US: {
    countryCode: "US",
    countryName: "United States",
    phoneCode: "+1",
    prefix: "1",
    minLength: 10,
    maxLength: 10,
    // FIX: Menggunakan 1 polos tanpa tanda +
    pattern: /^(?:1)?(\d{10})$/,
    format: (digits: string) => {
      let clean = digits.replace(/\D/g, "");

      if (clean.startsWith("1")) {
        clean = clean.slice(1);
      }

      if (clean.length <= 3) {
        return clean ? `+1 (${clean}` : "";
      }
      if (clean.length <= 6) {
        return `+1 (${clean.slice(0, 3)}) ${clean.slice(3)}`;
      }
      return `+1 (${clean.slice(0, 3)}) ${clean.slice(3, 6)}-${clean.slice(6, 10)}`;
    },
  },
};

export function detectCountryFromPhone(phone: string): string {
  const numericOnly = phone.replace(/\D/g, "");
  if (numericOnly.startsWith("62")) return "ID";
  if (numericOnly.startsWith("1")) return "US";
  if (numericOnly.startsWith("0")) return "ID";
  return "ID";
}

export function formatPhoneByCountry(phone: string, countryCode: string = "ID"): string {
  const config = COUNTRY_PHONE_CONFIGS[countryCode.toUpperCase()];
  if (!config) return phone;
  return config.format(phone);
}

// FIX FINAL: Bersihkan string dari karakter non-digit sebelum test regex dilakukan
export function validatePhoneForCountry(phone: string, countryCode: string = "ID"): boolean {
  const config = COUNTRY_PHONE_CONFIGS[countryCode.toUpperCase()];

  if (!config) {
    const digitsOnly = phone.replace(/\D/g, "");
    return digitsOnly.length >= 7 && digitsOnly.length <= 15;
  }

  const clean = phone.replace(/\D/g, "");
  return config.pattern.test(clean);
}

export function normalizePhone(phone: string, countryCode: string = "ID"): string {
  const config = COUNTRY_PHONE_CONFIGS[countryCode.toUpperCase()];
  if (!config) return phone;

  let clean = phone.replace(/\D/g, "");

  if (clean.startsWith(config.prefix)) {
    clean = clean.slice(config.prefix.length);
  }
  if (clean.startsWith("0")) {
    clean = clean.slice(1);
  }

  return clean ? `${config.phoneCode}${clean}` : "";
}