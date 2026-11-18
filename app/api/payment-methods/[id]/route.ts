// app/api/payment-methods/[id]/route.ts

import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const supabase = await createClient();

  try {
    // =========================
    // AUTH CHECK
    // =========================
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { id } = await params;

    // =========================
    // REQUEST BODY
    // =========================
    const body = await request.json();

    console.log("PAYMENT METHOD UPDATE BODY:", body);

    const {
      is_default,
      is_active,
    } = body;

    // =========================
    // DEFAULT PAYMENT HANDLING
    // =========================
    if (is_default === true) {
      const { error: resetError } = await supabase
        .from("saved_payment_methods")
        .update({ is_default: false })
        .eq("user_id", user.id);

      if (resetError) {
        console.error(
          "RESET DEFAULT PAYMENT ERROR:",
          resetError,
        );

        return NextResponse.json(
          {
            error: resetError.message,
            details: resetError.details,
            hint: resetError.hint,
            code: resetError.code,
          },
          { status: 400 },
        );
      }
    }

    // =========================
    // UPDATE PAYLOAD
    // =========================
    const updatePayload: Record<string, any> = {};

    if (typeof is_default === "boolean") {
      updatePayload.is_default = is_default;
    }

    if (typeof is_active === "boolean") {
      updatePayload.is_active = is_active;
    }

    updatePayload.updated_at = new Date().toISOString();

    console.log(
      "PAYMENT METHOD UPDATE PAYLOAD:",
      updatePayload,
    );

    // =========================
    // UPDATE PAYMENT METHOD
    // =========================
    const { data, error } = await supabase
      .from("saved_payment_methods")
      .update(updatePayload)
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error) {
      console.error(
        "SUPABASE PAYMENT UPDATE ERROR:",
        error,
      );

      return NextResponse.json(
        {
          error: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
        },
        { status: 400 },
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Payment method not found" },
        { status: 404 },
      );
    }

    console.log("PAYMENT METHOD UPDATED:", data);

    return NextResponse.json(data);
  } catch (error: any) {
    console.error(
      "PATCH PAYMENT METHOD ERROR:",
      error,
    );

    return NextResponse.json(
      {
        error:
          error?.message ||
          "Failed to update payment method",
        details: error?.details || null,
        hint: error?.hint || null,
        code: error?.code || null,
      },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const supabase = await createClient();

  try {
    // =========================
    // AUTH CHECK
    // =========================
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { id } = await params;

    // =========================
    // GET PAYMENT METHOD
    // =========================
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

    // =========================
    // DELETE PAYMENT METHOD
    // =========================
    const { error } = await supabase
      .from("saved_payment_methods")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      console.error(
        "SUPABASE PAYMENT DELETE ERROR:",
        error,
      );

      return NextResponse.json(
        {
          error: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
        },
        { status: 400 },
      );
    }

    // =========================
    // AUTO SET NEW DEFAULT
    // =========================
    if (existingPayment.is_default) {
      const { data: remainingPayments } = await supabase
        .from("saved_payment_methods")
        .select("id")
        .eq("user_id", user.id)
        .limit(1);

      if (
        remainingPayments &&
        remainingPayments.length > 0
      ) {
        await supabase
          .from("saved_payment_methods")
          .update({ is_default: true })
          .eq("id", remainingPayments[0].id);
      }
    }

    console.log(
      "PAYMENT METHOD DELETED:",
      existingPayment.id,
    );

    return NextResponse.json({
      success: true,
      deleted_id: existingPayment.id,
    });
  } catch (error: any) {
    console.error(
      "DELETE PAYMENT METHOD ERROR:",
      error,
    );

    return NextResponse.json(
      {
        error:
          error?.message ||
          "Failed to delete payment method",
        details: error?.details || null,
        hint: error?.hint || null,
        code: error?.code || null,
      },
      { status: 500 },
    );
  }
}