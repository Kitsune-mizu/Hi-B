"use server";

import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { revalidatePath } from "next/cache";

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

  const { supabase, user } = auth;

  const profileData = {
    name: params.name?.trim() || null,
    phone: params.phone?.trim() || null,
    address: params.address?.trim() || null,
    country: params.country?.trim() || null,
    province: params.province?.trim() || null,
    city: params.city?.trim() || null,
    district: params.district?.trim() || null,
    subdistrict: params.subdistrict?.trim() || null,
    street: params.street?.trim() || null,
  };

  const { error } = await supabase
    .from("users")
    .update({
      ...profileData,
      postal_code: params.postalCode?.trim() || null,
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
