"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, phone, address } = body;

    // Use admin client to bypass RLS for profile updates
    const adminSupabase = createAdminClient();

    // Build update object with only provided fields (partial update)
    const updateData: any = {};
    if (name !== undefined && name.trim() !== "") updateData.name = name.trim();
    if (phone !== undefined && phone.trim() !== "") updateData.phone = phone.trim();
    if (address !== undefined && address.trim() !== "") updateData.address = address.trim();

    // Add updated_at timestamp
    updateData.updated_at = new Date().toISOString();

    const { data, error } = await adminSupabase
      .from("users")
      .update(updateData)
      .eq("id", user.id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ 
      success: true, 
      data 
    });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}
