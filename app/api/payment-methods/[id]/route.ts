import { NextResponse } from "next/server";
import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { resetUserDefaultPaymentMethod } from "@/lib/helpers/payment-method-helpers";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthenticatedUserSession();

    if (!auth.ok) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { supabase, user } = auth;
    const { id } = await params;

    const body = await request.json();
    const { is_default, is_active } = body;

    if (is_default === true) {
      const resetResponse = await resetUserDefaultPaymentMethod(
        supabase,
        user.id,
      );

      if (resetResponse) {
        return resetResponse;
      }
    }

    const updatePayload: Record<string, unknown> = {};

    if (typeof is_default === "boolean") {
      updatePayload.is_default = is_default;
    }

    if (typeof is_active === "boolean") {
      updatePayload.is_active = is_active;
    }

    updatePayload.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from("saved_payment_methods")
      .update(updatePayload)
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error) {
      console.error("SUPABASE PAYMENT UPDATE ERROR:", error);

      return NextResponse.json(
        { error: "Failed to update payment method" },
        { status: 400 },
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Payment method not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("PATCH PAYMENT METHOD ERROR:", error);

    return NextResponse.json(
      { error: "Failed to update payment method" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthenticatedUserSession();

    if (!auth.ok) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { supabase, user } = auth;
    const { id } = await params;

    const { data: existingPayment, error: fetchError } =
      await supabase
        .from("saved_payment_methods")
        .select("*")
        .eq("id", id)
        .eq("user_id", user.id)
        .single();

    if (fetchError || !existingPayment) {
      return NextResponse.json(
        { error: "Payment method not found" },
        { status: 404 },
      );
    }

    const { error } = await supabase
      .from("saved_payment_methods")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      console.error("SUPABASE PAYMENT DELETE ERROR:", error);

      return NextResponse.json(
        { error: "Failed to delete payment method" },
        { status: 400 },
      );
    }

    if (existingPayment.is_default) {
      const { data: remainingPayments } = await supabase
        .from("saved_payment_methods")
        .select("id")
        .eq("user_id", user.id)
        .limit(1);

      if (remainingPayments && remainingPayments.length > 0) {
        await supabase
          .from("saved_payment_methods")
          .update({ is_default: true })
          .eq("id", remainingPayments[0].id);
      }
    }

    return NextResponse.json({
      success: true,
      deleted_id: existingPayment.id,
    });
  } catch (error) {
    console.error("DELETE PAYMENT METHOD ERROR:", error);

    return NextResponse.json(
      { error: "Failed to delete payment method" },
      { status: 500 },
    );
  }
}
