"use client";

import { useState, useMemo } from "react";
import { m, useMotionTemplate, useMotionValue } from "motion/react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { profileFormSchema, type ProfileFormValues } from "@/lib/validations";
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
  const anyUser = user as Record<string, any> | null;

  const initialData = useMemo<ProfileFormValues>(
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

  const [savedSnapshot, setSavedSnapshot] = useState<ProfileFormValues>(initialData);

  const mouseX = useMotionValue(-320);
  const mouseY = useMotionValue(-320);
  const cardSpotlight = useMotionTemplate`radial-gradient(320px circle at ${mouseX}px ${mouseY}px, rgba(255, 230, 0, 0.08), rgba(220, 38, 38, 0.02) 50%, transparent 80%)`;

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { isSubmitting, isDirty, errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: initialData,
  });

  const formData = watch();

  const onValidSubmit = async (values: ProfileFormValues) => {
    const formattedAddressLines = [
      values.street,
      [values.subdistrict, values.district].filter(Boolean).join(", "),
      [values.city, values.province].filter(Boolean).join(", "),
      values.postalCode,
      values.country,
    ];

    const compiledAddress = formattedAddressLines
      .filter((line) => line && line.trim())
      .join("\n")
      .trim();

    const result = await updateProfileAction({
      name: values.name.trim(),
      phone: values.phone.trim() ? normalizePhone(values.phone, "ID") : "",
      address: compiledAddress,
      country: values.country.trim(),
      province: values.province.trim(),
      city: values.city.trim(),
      district: values.district.trim(),
      subdistrict: values.subdistrict.trim(),
      postalCode: values.postalCode.trim(),
      street: values.street.trim(),
    });

    if (result.error) {
      toast.error(result.error);
      return;
    }

    toast.success("Profile updated successfully");
    setSavedSnapshot(values);
    reset(values);

    window.dispatchEvent(
      new CustomEvent("profile:updated", {
        detail: { name: values.name, role: user?.role ?? "customer" },
      }),
    );

    router.refresh();
  };

  const handleCancel = () => {
    reset(savedSnapshot);
  };

  const isValidPhone =
    !formData.phone || validatePhoneForCountry(formData.phone, "ID");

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
    <m.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      onMouseMove={handleCardMouseMove}
      onMouseLeave={() => {
        mouseX.set(-320);
        mouseY.set(-320);
      }}
      className="group relative w-full max-w-7xl mx-auto"
    >
    <Card className="relative border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute top-0 left-6 h-[2px] w-14 bg-red-600 z-20"
      />
      <m.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: cardSpotlight }}
      />
      <CardHeader className="relative z-10 px-6 py-5 border-b border-slate-100 bg-slate-50/50">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm font-black text-slate-900 tracking-wide flex items-center uppercase">
            PROFILE INFORMATION{" "}
            <span className="text-red-600 mx-2 font-bold">/</span>{" "}
            <span className="normal-case font-bold text-slate-400 text-xs">
              {"\u4f1a\u54e1\u60c5\u5831"}
            </span>
          </CardTitle>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-slate-600 uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FFE600] ring-1 ring-slate-900/20" />
            USR-SYNC
          </span>
        </div>
        <CardDescription className="text-slate-400 text-xs font-medium mt-1">
          Update your personal information and contact details
        </CardDescription>
      </CardHeader>

      <CardContent className="p-6">
        <form onSubmit={handleSubmit(onValidSubmit)} className="space-y-8">
          {/* SECTION 1: PERSONAL DETAILS */}
          <div className="space-y-4">
            <h3 className="text-xs font-black text-slate-900 tracking-wider uppercase flex items-center gap-2">
              <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Personal Details</span>
              <span className="text-red-600 font-bold">/</span>
              <span className="text-slate-400 font-bold normal-case text-[11px]">
                {"\u500b\u4eba\u8a2d\u5b9a"}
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
                  {...register("name")}
                  placeholder="e.g., Tarou Yamada"
                  className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
                />
                {errors.name && (
                  <p className="text-[11px] font-semibold text-red-500">{errors.name.message}</p>
                )}
                {savedSnapshot.name && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {savedSnapshot.name}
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
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  {...register("phone", {
                    onChange: (e) => {
                      const formatted = formatPhoneByCountry(e.target.value, "ID");
                      setValue("phone", formatted, { shouldDirty: true, shouldValidate: true });
                    },
                  })}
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
                {savedSnapshot.phone && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {savedSnapshot.phone}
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
                {"\u304a\u5c4a\u3051\u5148\u4f4f\u6240"}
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
                  onValueChange={(value) => {
                    setValue("country", value, { shouldDirty: true });
                    setValue("province", "", { shouldDirty: true });
                  }}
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
                {savedSnapshot.country && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {savedSnapshot.country}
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
                    setValue("province", value, { shouldDirty: true })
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
                {savedSnapshot.province && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {savedSnapshot.province}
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
                  {...register("city")}
                  placeholder="e.g., Shibuya-ku or Shinjuku-ku"
                  className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
                />
                {savedSnapshot.city && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {savedSnapshot.city}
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
                  {...register("district")}
                  placeholder="e.g., Jinguumae"
                  className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
                />
                {savedSnapshot.district && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {savedSnapshot.district}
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
                  {...register("subdistrict")}
                  placeholder="e.g., 4-chome"
                  className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none"
                />
                {savedSnapshot.subdistrict && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {savedSnapshot.subdistrict}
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
                  type="text"
                  inputMode="numeric"
                  {...register("postalCode")}
                  placeholder="e.g., 150-0001"
                  className="h-10 rounded-xl border-slate-200 bg-white text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 shadow-none font-mono"
                />
                {savedSnapshot.postalCode && (
                  <p className="text-[11px] font-medium text-slate-400">
                    Last saved: {savedSnapshot.postalCode}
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
                {...register("street")}
                placeholder="e.g., 1-2-3 Omotesando, Hikaru Building Apt 401"
                className="bg-white border-slate-200 text-slate-800 text-sm focus-visible:ring-1 focus-visible:ring-slate-400 focus-visible:border-slate-400 rounded-xl p-3 resize-none shadow-none"
                rows={3}
              />
              {savedSnapshot.street && (
                <p className="text-[11px] font-medium text-slate-400">
                  Last saved: {savedSnapshot.street}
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
                {"\u4f4f\u6240\u30d7\u30ec\u30d3\u30e5\u30fc"}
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
              disabled={isSubmitting || !isDirty}
              className="bg-slate-900 text-white hover:bg-slate-800 h-10 px-6 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <div className="flex items-center justify-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving Changes...</span>
                </div>
              ) : (
                "Save Changes"
              )}
            </Button>

            {isDirty && (
              <Button
                type="button"
                onClick={handleCancel}
                disabled={isSubmitting}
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
    </m.div>
  );
}
