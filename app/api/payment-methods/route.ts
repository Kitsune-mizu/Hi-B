// app/api/payment-methods/route.ts

import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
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

    // =========================
    // FETCH PAYMENT METHODS
    // =========================
    const { data, error } = await supabase
      .from("saved_payment_methods")
      .select("*")
      .eq("user_id", user.id)
      .order("is_default", {
        ascending: false,
      })
      .order("created_at", {
        ascending: false,
      });

    if (error) {
      console.error(
        "GET PAYMENT METHODS ERROR:",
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

    const normalizedPayments = (data || []).map(
      (payment) => ({
        ...payment,

        // extra helper
        masked_number:
          payment.card_number || "****-****-****-0000",

        display_name:
          payment.card_type && payment.card_number
            ? `${payment.card_type.toUpperCase()} ${payment.card_number}`
            : payment.method_type || "Payment Method",
      }),
    );

    return NextResponse.json(normalizedPayments);
  } catch (error: any) {
    console.error(
      "FETCH PAYMENT METHODS ERROR:",
      error,
    );

    return NextResponse.json(
      {
        error:
          error?.message ||
          "Failed to fetch payment methods",
        details: error?.details || null,
        hint: error?.hint || null,
        code: error?.code || null,
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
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

    // =========================
    // REQUEST BODY
    // =========================
    const body = await request.json();

    console.log(
      "CREATE PAYMENT METHOD BODY:",
      body,
    );

    const {
      method_type,
      card_number,
      card_holder,
      card_brand,
      expiry_date,
      is_default,
    } = body;

    // =========================
    // VALIDATION
    // =========================
    if (
      !method_type ||
      !card_number ||
      !card_holder
    ) {
      return NextResponse.json(
        {
          error:
            "method_type, card_number, and card_holder are required",
        },
        { status: 400 },
      );
    }

    // =========================
    // NORMALIZE CARD NUMBER
    // =========================
    const cleanCardNumber = String(card_number)
      .replace(/\s/g, "")
      .replace(/-/g, "");

    const last4 = cleanCardNumber.slice(-4);

    const maskedCardNumber =
      last4.length === 4
        ? `****-****-****-${last4}`
        : "****-****-****-0000";

    // =========================
    // EXPIRY PARSE
    // =========================
    let expiryMonth: number | null = null;
    let expiryYear: number | null = null;

    if (
      expiry_date &&
      typeof expiry_date === "string" &&
      expiry_date.includes("/")
    ) {
      const [month, year] =
        expiry_date.split("/");

      expiryMonth = Number(month);

      expiryYear =
        year.length === 2
          ? Number(`20${year}`)
          : Number(year);
    }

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
    // INSERT PAYLOAD
    // =========================
    const payload = {
      user_id: user.id,

      method_type:
        method_type?.trim?.() || "card",

      card_number: maskedCardNumber,

      card_holder_name:
        card_holder?.trim?.() || null,

      card_type:
        card_brand?.trim?.() || null,

      expiry_month: expiryMonth,

      expiry_year: expiryYear,

      is_default: Boolean(is_default),

      is_active: true,
    };

    console.log(
      "CREATE PAYMENT METHOD PAYLOAD:",
      payload,
    );

    // =========================
    // INSERT PAYMENT METHOD
    // =========================
    const { data, error } = await supabase
      .from("saved_payment_methods")
      .insert([payload])
      .select()
      .single();

    if (error) {
      console.error(
        "SUPABASE PAYMENT INSERT ERROR:",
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

    console.log(
      "PAYMENT METHOD CREATED:",
      data,
    );

    return NextResponse.json(data, {
      status: 201,
    });
  } catch (error: any) {
    console.error(
      "CREATE PAYMENT METHOD ERROR:",
      error,
    );

    return NextResponse.json(
      {
        error:
          error?.message ||
          "Failed to create payment method",
        details: error?.details || null,
        hint: error?.hint || null,
        code: error?.code || null,
      },
      { status: 500 },
    );
  }
}