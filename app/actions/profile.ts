"use server";

import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { revalidatePath } from "next/cache";
import { updateProfilePayloadSchema, validateWithSchema } from "@/lib/validations";

interface UpdateProfileParams {
  name: string;
  phone: string;
  address: string;
  country: string;
  province: string;
  city: string;
  district: string;
  subdistrict: string;
  postalCode: string;
  street: string;
}

export async function updateProfileAction(params: UpdateProfileParams) {
  const auth = await getAuthenticatedUserSession();
  if (!auth.ok) {
    return {
      error:
        auth.reason === "unverified"
          ? "Please verify your email address"
          : "Not authenticated",
    };
  }

  const validated = validateWithSchema(updateProfilePayloadSchema, params);
  if (!validated.success) {
    return { error: validated.error };
  }

  const { supabase, user } = auth;
  const clean = validated.data;

  const profileData = {
    name: clean.name || null,
    phone: clean.phone || null,
    address: clean.address || null,
    country: clean.country || null,
    province: clean.province || null,
    city: clean.city || null,
    district: clean.district || null,
    subdistrict: clean.subdistrict || null,
    street: clean.street || null,
  };

  const { error } = await supabase
    .from("users")
    .update({
      ...profileData,
      postal_code: clean.postalCode || null,
    })
    .eq("id", user.id);

  if (error) return { error: error.message };

  const { error: metadataError } = await supabase.auth.updateUser({
    data: {
      data: profileData,
    },
  });

  if (metadataError) {
    console.error("[Profile] Auth metadata update failed:", metadataError);

    return {
      error: `Profile saved, but session synchronization failed: ${metadataError.message}`,
      profileSaved: true,
    };
  }

  revalidatePath("/account");
  return { success: true };
}
