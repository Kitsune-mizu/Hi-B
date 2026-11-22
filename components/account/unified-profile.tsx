"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import { updateProfileAction } from "@/app/actions/profile";
import { Loader2, User, MapPin, FileText } from "lucide-react";
import {
  formatPhoneByCountry,
  normalizePhone,
  validatePhoneForCountry,
} from "@/lib/helpers/phone-formatter";
import {
  SUPPORTED_COUNTRIES,
  INDONESIAN_PROVINCES,
  US_STATES,
} from "@/lib/helpers/address-helpers";
import type { User as UserType } from "@/lib/types";

interface UnifiedProfileProps {
  user: UserType | null;
}

export function UnifiedProfile({ user }: UnifiedProfileProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // Cast user ke 'any' secara lokal untuk menghindari error properti yang tidak terdefinisi pada tipe 'User'
  const anyUser = user as any;

  // Nilai awal form yang mengambil data profile lengkap dari database
  const initialData = useMemo(
    () => ({
      name: user?.name || "",
      phone: anyUser?.phone || "",
      country: anyUser?.country || "Japan",
      province: anyUser?.province || "",
      city: anyUser?.city || "",
      district: anyUser?.district || "",
      subdistrict: anyUser?.subdistrict || "",
      postalCode: anyUser?.postalCode || anyUser?.postal_code || "",
      street: anyUser?.street || "",
    }),
    [user, anyUser],
  );

  const [originalData, setOriginalData] = useState(initialData);
  const [formData, setFormData] = useState(initialData);

  // Helper untuk membandingkan perubahan seluruh field form secara akurat
  const checkForChanges = (
    updatedData: typeof formData,
    currentOriginalData: typeof originalData,
  ) => {
    return JSON.stringify(updatedData) !== JSON.stringify(currentOriginalData);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    let updatedValue = value;

    if (name === "phone") {
      updatedValue = formatPhoneByCountry(value, "ID");
    }

    const updatedData = {
      ...formData,
      [name]: updatedValue,
    };

    setFormData(updatedData);
    setHasChanges(checkForChanges(updatedData, originalData));
  };

  const handleSelectChange = (name: string, value: string) => {
    const updatedData = {
      ...formData,
      [name]: value,
      ...(name === "country" ? { province: "" } : {}),
    };

    setFormData(updatedData);
    setHasChanges(checkForChanges(updatedData, originalData));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validasi nomor telepon opsional
    if (formData.phone && !validatePhoneForCountry(formData.phone, "ID")) {
      toast.error("Please enter a valid phone number format");
      return;
    }

    setIsLoading(true);

    // Menyusun teks multi-line address yang bersih untuk keperluan ekspedisi logistik
    const formattedAddressLines = [
      formData.street,
      [formData.subdistrict, formData.district].filter(Boolean).join(", "),
      [formData.city, formData.province].filter(Boolean).join(", "),
      formData.postalCode,
      formData.country,
    ];

    const payload: any = {};
    if (formData.name.trim()) payload.name = formData.name.trim();
    if (formData.phone.trim())
      payload.phone = normalizePhone(formData.phone, "ID");
    if (formData.country.trim()) payload.country = formData.country.trim();
    if (formData.province.trim()) payload.province = formData.province.trim();
    if (formData.city.trim()) payload.city = formData.city.trim();
    if (formData.district.trim()) payload.district = formData.district.trim();
    if (formData.subdistrict.trim())
      payload.subdistrict = formData.subdistrict.trim();
    if (formData.postalCode.trim())
      payload.postalCode = formData.postalCode.trim();
    if (formData.street.trim()) payload.street = formData.street.trim();

    if (
      formattedAddressLines
        .filter((line) => line && line.trim())
        .join("\n")
        .trim()
    ) {
      payload.address = formattedAddressLines
        .filter((line) => line && line.trim())
        .join("\n");
    }

    const result = await updateProfileAction(payload);

    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success("Profile updated successfully");

      // Perbarui base data asli agar menjadi patokan baru untuk deteksi 'Cancel' & 'hasChanges'
      const savedState = { ...formData };
      setOriginalData(savedState);
      setFormData(savedState);
      setHasChanges(false);

      window.dispatchEvent(
        new CustomEvent("profile:updated", {
          detail: { name: formData.name, role: user?.role ?? "customer" },
        }),
      );

      router.refresh();
    }

    setIsLoading(false);
  };

  const handleCancel = () => {
    setFormData(originalData);
    setHasChanges(false);
  };

  const isValidPhone =
    !formData.phone || validatePhoneForCountry(formData.phone, "ID");

  // Fungsi kompilasi teks Live Address Preview terintegrasi
  const livePreviewAddress = useMemo(() => {
    const subdistrictDistrict = [formData.subdistrict, formData.district]
      .filter(Boolean)
      .join(", ");
    const cityProvince = [formData.city, formData.province]
      .filter(Boolean)
      .join(", ");

    return [
      formData.street,
      subdistrictDistrict,
      cityProvince,
      formData.postalCode,
      formData.country,
    ]
      .filter((line) => line && line.trim())
      .join("\n");
  }, [formData]);

  return (
    <Card className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden w-full max-w-7xl mx-auto">
      <CardHeader className="px-6 py-5 border-b border-slate-100 bg-slate-50/50">
        <CardTitle className="text-sm font-black text-slate-900 tracking-wide flex items-center uppercase">
          PROFILE INFORMATION{" "}
          <span className="text-red-600 mx-2 font-bold">/</span>{" "}
          <span className="normal-case font-bold text-slate-400 text-xs">
            会員情報
          </span>
        </CardTitle>
        <CardDescription className="text-slate-400 text-xs font-medium mt-1">
          Update your personal information and contact details
        </CardDescription>
      </CardHeader>

      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* SECTION 1: PERSONAL DETAILS */}
          <div className="space-y-4">
            <h3 className="text-xs font-black text-slate-900 tracking-wider uppercase flex items-center gap-2">
              <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Personal Details</span>
              <span className="text-red-600 font-bold">/</span>
              <span className="text-slate-400 font-bold normal-case text-[11px]">
                個人設定
              </span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label
                  htmlFor="name"
                  className="text-[11px] font-bold text-slate-500 uppercase tracking-wider"
                >
                  Full Name
                </Label>
                <Input
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g., Tarou Yamada"
                  className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
                />
                {originalData.name && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {originalData.name}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="phone"
                  className="text-[11px] font-bold text-slate-500 uppercase tracking-wider"
                >
                  Phone Number
                </Label>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="e.g., +62 812-3456-7890"
                  className={`h-10 rounded-xl bg-white text-slate-800 text-sm focus-visible:ring-1 shadow-none transition-colors ${
                    formData.phone && !isValidPhone
                      ? "border-red-500 focus-visible:ring-red-400 focus-visible:border-red-400"
                      : "border-slate-200 focus-visible:ring-slate-400 focus-visible:border-slate-400"
                  }`}
                />
                {formData.phone && !isValidPhone && (
                  <p className="text-[11px] font-semibold text-red-500">
                    Invalid phone number format (optional field)
                  </p>
                )}
                {originalData.phone && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {originalData.phone}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="email"
                className="text-[11px] font-bold text-slate-500 uppercase tracking-wider"
              >
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                value={user?.email || ""}
                disabled
                className="h-10 rounded-xl border-slate-200 bg-slate-50 text-slate-400 text-sm shadow-none cursor-not-allowed select-none"
              />
              <p className="text-[11px] font-medium text-slate-400">
                Email account verification is locked and cannot be changed.
              </p>
            </div>
          </div>

          {/* SECTION 2: SHIPPING ADDRESS */}
          <div className="space-y-4 pt-6 border-t border-dashed border-slate-200/80">
            <h3 className="text-xs font-black text-slate-900 tracking-wider uppercase flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Shipping Address</span>
              <span className="text-red-600 font-bold">/</span>
              <span className="text-slate-400 font-bold normal-case text-[11px]">
                お届け先住所
              </span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label
                  htmlFor="country"
                  className="text-[11px] font-bold text-slate-500 uppercase tracking-wider"
                >
                  Country
                </Label>
                <Select
                  value={formData.country}
                  onValueChange={(value) => handleSelectChange("country", value)}
                >
                  <SelectTrigger className="w-full h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus:ring-1 focus:ring-slate-400 focus:border-slate-400 shadow-none">
                    <SelectValue placeholder="Select country" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-slate-200 shadow-lg">
                    {SUPPORTED_COUNTRIES.map((country) => (
                      <SelectItem
                        key={country.code}
                        value={country.name}
                        className="rounded-lg font-medium text-slate-700 focus:bg-slate-50 focus:text-slate-950 transition-colors cursor-pointer"
                      >
                        {country.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {originalData.country && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {originalData.country}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="province"
                  className="text-[11px] font-bold text-slate-500 uppercase tracking-wider"
                >
                  Province / State / Prefecture
                </Label>
                <Select
                  value={formData.province}
                  onValueChange={(value) =>
                    handleSelectChange("province", value)
                  }
                >
                  <SelectTrigger className="w-full h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus:ring-1 focus:ring-slate-400 focus:border-slate-400 shadow-none">
                    <SelectValue placeholder="Select province or prefecture" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-slate-200 shadow-lg max-h-60">
                    {formData.country === "Indonesia" &&
                      INDONESIAN_PROVINCES.map((province) => (
                        <SelectItem
                          key={province.code}
                          value={province.name}
                          className="rounded-lg font-medium text-slate-700 focus:bg-slate-50 focus:text-slate-950 transition-colors cursor-pointer"
                        >
                          {province.name}
                        </SelectItem>
                      ))}

                    {formData.country === "United States" &&
                      US_STATES.map((state) => (
                        <SelectItem
                          key={state.code}
                          value={state.name}
                          className="rounded-lg font-medium text-slate-700 focus:bg-slate-50 focus:text-slate-950 transition-colors cursor-pointer"
                        >
                          {state.name}
                        </SelectItem>
                      ))}

                    {formData.country !== "Indonesia" &&
                      formData.country !== "United States" && (
                        <SelectItem
                          value="none"
                          disabled
                          className="rounded-lg font-medium text-slate-400"
                        >
                          No predefined regions (Type manually below)
                        </SelectItem>
                      )}
                  </SelectContent>
                </Select>
                {originalData.province && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {originalData.province}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="city"
                  className="text-[11px] font-bold text-slate-500 uppercase tracking-wider"
                >
                  City
                </Label>
                <Input
                  id="city"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  placeholder="e.g., Shibuya-ku or Shinjuku-ku"
                  className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
                />
                {originalData.city && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {originalData.city}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="district"
                  className="text-[11px] font-bold text-slate-500 uppercase tracking-wider"
                >
                  District / Ward
                </Label>
                <Input
                  id="district"
                  name="district"
                  value={formData.district}
                  onChange={handleChange}
                  placeholder="e.g., Jinguumae"
                  className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
                />
                {originalData.district && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {originalData.district}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="subdistrict"
                  className="text-[11px] font-bold text-slate-500 uppercase tracking-wider"
                >
                  Subdistrict / Block
                </Label>
                <Input
                  id="subdistrict"
                  name="subdistrict"
                  value={formData.subdistrict}
                  onChange={handleChange}
                  placeholder="e.g., 4-chome"
                  className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
                />
                {originalData.subdistrict && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {originalData.subdistrict}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="postalCode"
                  className="text-[11px] font-bold text-slate-500 uppercase tracking-wider"
                >
                  Postal Code
                </Label>
                <Input
                  id="postalCode"
                  name="postalCode"
                  type="text"
                  inputMode="numeric"
                  value={formData.postalCode}
                  onChange={handleChange}
                  placeholder="e.g., 150-0001"
                  className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none font-mono"
                />
                {originalData.postalCode && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {originalData.postalCode}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="street"
                className="text-[11px] font-bold text-slate-500 uppercase tracking-wider"
              >
                Street Address Details
              </Label>
              <Textarea
                id="street"
                name="street"
                value={formData.street}
                onChange={handleChange}
                placeholder="e.g., 1-2-3 Omotesando, Hikaru Building Apt 401"
                className="bg-white border-slate-200 text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 rounded-xl p-3 resize-none shadow-none"
                rows={3}
              />
              {originalData.street && (
                <p className="text-[11px] font-medium text-slate-400">
                  Last saved: {originalData.street}
                </p>
              )}
            </div>
          </div>

          {/* SECTION 3: LIVE PREVIEW ALAMAT TERINTEGRASI */}
          <div className="space-y-3 pt-6 border-t border-dashed border-slate-200/80">
            <h3 className="text-xs font-black text-slate-900 tracking-wider uppercase flex items-center gap-2">
              <FileText className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Compiled Address Preview</span>
              <span className="text-red-600 font-bold">/</span>
              <span className="text-slate-400 font-bold normal-case text-[11px]">
                住所プレビュー
              </span>
            </h3>

            <div className="bg-slate-50/70 text-slate-700 text-xs font-semibold p-4 rounded-xl border border-slate-200/70 border-l-2 border-l-red-600 whitespace-pre-wrap leading-relaxed min-h-[56px] flex items-center">
              {livePreviewAddress || (
                <span className="text-slate-400 font-normal italic">
                  Address matrices incomplete
                </span>
              )}
            </div>
          </div>

          {/* SUBMIT ACTION */}
          <div className="pt-6 flex items-center gap-3 border-t border-slate-100">
            <Button
              type="submit"
              disabled={isLoading || !hasChanges}
              className="bg-slate-900 text-white hover:bg-slate-800 h-10 px-6 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <div className="flex items-center justify-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving Changes...</span>
                </div>
              ) : (
                "Save Changes"
              )}
            </Button>

            {hasChanges && (
              <Button
                type="button"
                onClick={handleCancel}
                disabled={isLoading}
                variant="outline"
                className="h-10 px-6 rounded-xl text-xs font-bold uppercase tracking-wider border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}