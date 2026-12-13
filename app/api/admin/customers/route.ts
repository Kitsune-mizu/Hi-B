"use server";

import { NextResponse } from "next/server";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";

const ALLOWED_CUSTOMER_SORTS = new Set(["created_at", "name", "email"]);

export async function GET(request: Request) {
  try {
    const auth = await requireAdminApiSession("customers");

    if (!auth.ok) {
      return auth.response;
    }

    const { supabase } = auth;

    const url = new URL(request.url);
    const rawSearch = url.searchParams.get("search") || "";
    const safeSearch = rawSearch.replace(/[,%()]/g, " ").trim();
    const rawSort = url.searchParams.get("sort") || "created_at";
    const sort = ALLOWED_CUSTOMER_SORTS.has(rawSort) ? rawSort : "created_at";
    const order = url.searchParams.get("order") || "desc";
    const parsedLimit = parseInt(url.searchParams.get("limit") || "50", 10);
    const parsedOffset = parseInt(url.searchParams.get("offset") || "0", 10);
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 100)
      : 50;
    const offset = Number.isFinite(parsedOffset) ? Math.max(parsedOffset, 0) : 0;

    let query = supabase
      .from("users")
      .select(
        `
        id,
        name,
        email,
        phone,
        address,
        role,
        created_at,
        orders(count)
      `,
        { count: "exact" },
      )
      .neq("role", "admin");

    if (safeSearch) {
      query = query.or(
        `name.ilike.%${safeSearch}%,email.ilike.%${safeSearch}%`,
      );
    }

    query = query
      .order(sort, { ascending: order === "asc" })
      .range(offset, offset + limit - 1);

    const { data: customers, count, error } = await query;

    if (error) throw error;

    return NextResponse.json({
      customers,
      total: count,
      limit,
      offset,
    });
  } catch (error) {
    console.error("Get customers error:", error);
    return NextResponse.json(
      { error: "Failed to fetch customers" },
      { status: 500 },
    );
  }
}
