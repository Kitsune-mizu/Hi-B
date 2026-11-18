"use server";

import { createClient } from "@/lib/supabase/server";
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
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Not authenticated" };
  }

  const { error } = await supabase
    .from("users")
    .update({
      name: params.name || null,
      phone: params.phone || null,
      address: params.address || null,
      country: params.country || null,
      province: params.province || null,
      city: params.city || null,
      district: params.district || null,
      subdistrict: params.subdistrict || null,
      postal_code: params.postalCode || null,
      street: params.street || null,
    })
    .eq("id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/account");
  return { success: true };
}
