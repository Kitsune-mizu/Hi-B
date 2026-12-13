import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiSession } from "@/lib/supabase/admin-auth";
import { createAdminClient } from "@/lib/supabase/server";
import {
  ALLOWED_ANALYTICS_PRESETS,
  parseDateInput,
  resolveAnalyticsDateRange,
  type PresetType,
} from "@/lib/analytics/date-range";
import {
  classifyStockSeverity,
  getGlobalInventoryThresholds,
  isMissingRelationError,
} from "@/lib/helpers/inventory-ledger";
import { getEffectiveProductPrice } from "@/lib/helpers/catalog-query";
import {
  generateCsvReport,
  generatePdfReport,
  generateXlsxReport,
  maskEmailForReport,
  type StructuredReportInput,
} from "@/lib/reports/export-generators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const exportQuerySchema = z.object({
  type: z.enum(["transactions", "products", "customers", "inventory"]),
  format: z.enum(["csv", "xlsx", "pdf"]),
  preset: z
    .enum(ALLOWED_ANALYTICS_PRESETS as [PresetType, ...PresetType[]])
    .default("last_30d"),
  from: z.string().nullable().optional(),
  to: z.string().nullable().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminApiSession("analytics");
    if (!auth.ok) {
      return auth.response;
    }

    const { searchParams } = new URL(request.url);
    const parsed = exportQuerySchema.safeParse({
      type: searchParams.get("type") || "transactions",
      format: searchParams.get("format") || "csv",
      preset: searchParams.get("preset") || "last_30d",
      from: searchParams.get("from"),
      to: searchParams.get("to"),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid export parameters" },
        { status: 400 },
      );
    }

    const { type, format, preset, from, to } = parsed.data;

    if (preset === "custom" && (!parseDateInput(from ?? null) || !parseDateInput(to ?? null))) {
      return NextResponse.json(
        { error: "Valid YYYY-MM-DD 'from' and 'to' dates are required for custom range export" },
        { status: 400 },
      );
    }

    const { start, end, rangeLabel } = resolveAnalyticsDateRange(
      preset,
      from ?? null,
      to ?? null,
    );
    const startIso = start.toISOString();
    const endIso = end.toISOString();
    const generatedAt = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";

    const adminSupabase = createAdminClient();
    let report: StructuredReportInput;

    if (type === "transactions") {
      const { data: orders, error } = await adminSupabase
        .from("orders")
        .select(
          "order_number, status, payment_method, shipping_method, carrier, subtotal, tax_amount, shipping_amount, total_price, currency, created_at",
        )
        .gte("created_at", startIso)
        .lte("created_at", endIso)
        .order("created_at", { ascending: false })
        .limit(5000);

      if (error) throw error;
      const rows = orders || [];
      const deliveredRevenue = rows
        .filter((o) => o.status === "delivered")
        .reduce((acc, o) => acc + Number(o.total_price || 0), 0);

      report = {
        title: "TRANSACTIONS REPORT",
        subtitle: "Orders & Settlement Summary (PII Minimized)",
        periodLabel: rangeLabel,
        generatedAt,
        sheetName: "Transactions",
        headers: [
          "Order Number",
          "Status",
          "Payment",
          "Shipping",
          "Carrier",
          "Subtotal (USD)",
          "Tax (USD)",
          "Shipping Fee (USD)",
          "Total (USD)",
          "Created At",
        ],
        rows: rows.map((o) => [
          o.order_number,
          o.status.toUpperCase(),
          o.payment_method.toUpperCase(),
          o.shipping_method.toUpperCase(),
          o.carrier.toUpperCase(),
          Number(o.subtotal ?? 0).toFixed(2),
          Number(o.tax_amount ?? 0).toFixed(2),
          Number(o.shipping_amount ?? 0).toFixed(2),
          Number(o.total_price ?? 0).toFixed(2),
          new Date(o.created_at).toISOString().slice(0, 19).replace("T", " "),
        ]),
        summaryPairs: [
          ["Total Orders", rows.length],
          ["Delivered Revenue", `$${deliveredRevenue.toFixed(2)}`],
          ["Currency", "USD"],
        ],
      };
    } else if (type === "products") {
      const [{ data: products, error: prodError }, { data: orderItems, error: itemError }] =
        await Promise.all([
          adminSupabase
            .from("products")
            .select("id, name, brand, category, price, discount_price, stock, is_active")
            .order("name", { ascending: true }),
          adminSupabase
            .from("order_items")
            .select("product_id, quantity, price")
            .gte("created_at", startIso)
            .lte("created_at", endIso)
            .limit(5000),
        ]);

      if (prodError) throw prodError;
      if (itemError) throw itemError;

      const salesMap = new Map<string, { units: number; revenue: number }>();
      for (const item of orderItems || []) {
        if (!item.product_id) continue;
        const current = salesMap.get(item.product_id) || { units: 0, revenue: 0 };
        current.units += Number(item.quantity || 0);
        current.revenue += Number(item.quantity || 0) * Number(item.price || 0);
        salesMap.set(item.product_id, current);
      }

      const productRows = products || [];
      report = {
        title: "PRODUCTS PERFORMANCE REPORT",
        subtitle: "Catalog Pricing, Stock & Period Sales",
        periodLabel: rangeLabel,
        generatedAt,
        sheetName: "Products",
        headers: [
          "Product Name",
          "Brand",
          "Category",
          "Regular Price",
          "Discount Price",
          "Effective Price",
          "Stock",
          "Units Sold",
          "Period Revenue",
          "Active",
        ],
        rows: productRows.map((p) => {
          const stats = salesMap.get(p.id) || { units: 0, revenue: 0 };
          return [
            p.name,
            p.brand || "—",
            p.category || "—",
            Number(p.price).toFixed(2),
            p.discount_price ? Number(p.discount_price).toFixed(2) : "—",
            getEffectiveProductPrice(p).toFixed(2),
            p.stock,
            stats.units,
            stats.revenue.toFixed(2),
            p.is_active ? "YES" : "NO",
          ];
        }),
        summaryPairs: [
          ["Catalog Products", productRows.length],
          [
            "Units Sold in Period",
            [...salesMap.values()].reduce((acc, s) => acc + s.units, 0),
          ],
        ],
      };
    } else if (type === "customers") {
      const [{ data: customers, error: custError }, { data: orders, error: ordError }] =
        await Promise.all([
          adminSupabase
            .from("users")
            .select("id, name, email, created_at")
            .neq("role", "admin")
            .order("created_at", { ascending: false })
            .limit(5000),
          adminSupabase
            .from("orders")
            .select("user_id, total_price, status")
            .gte("created_at", startIso)
            .lte("created_at", endIso)
            .limit(5000),
        ]);

      if (custError) throw custError;
      if (ordError) throw ordError;

      const spendMap = new Map<string, { orders: number; spent: number }>();
      for (const order of orders || []) {
        if (!order.user_id) continue;
        const curr = spendMap.get(order.user_id) || { orders: 0, spent: 0 };
        curr.orders += 1;
        if (order.status !== "cancelled") {
          curr.spent += Number(order.total_price || 0);
        }
        spendMap.set(order.user_id, curr);
      }

      const customerRows = customers || [];
      report = {
        title: "CUSTOMERS SUMMARY REPORT",
        subtitle: "Cohort Activity (PII Minimized / Masked Email)",
        periodLabel: rangeLabel,
        generatedAt,
        sheetName: "Customers",
        headers: [
          "Customer Ref",
          "Display Name",
          "Masked Email",
          "Orders (Period)",
          "Spent USD (Period)",
          "Joined Date",
        ],
        rows: customerRows.map((c) => {
          const stats = spendMap.get(c.id) || { orders: 0, spent: 0 };
          return [
            `USR-${c.id.slice(0, 8).toUpperCase()}`,
            c.name || "Customer",
            maskEmailForReport(c.email),
            stats.orders,
            stats.spent.toFixed(2),
            new Date(c.created_at).toISOString().slice(0, 10),
          ];
        }),
        summaryPairs: [
          ["Total Customers", customerRows.length],
          [
            "Active Buyers in Period",
            customerRows.filter((c) => (spendMap.get(c.id)?.orders || 0) > 0).length,
          ],
        ],
      };
    } else {
      // inventory
      const thresholds = await getGlobalInventoryThresholds(adminSupabase);
      const [{ data: products, error: prodError }, movementsRes] = await Promise.all([
        adminSupabase
          .from("products")
          .select("id, name, brand, category, stock, is_active")
          .order("stock", { ascending: true })
          .order("name", { ascending: true }),
        adminSupabase
          .from("inventory_movements")
          .select("product_id, quantity_delta")
          .gte("created_at", startIso)
          .lte("created_at", endIso)
          .limit(5000),
      ]);

      if (prodError) throw prodError;

      const movementMap = new Map<string, { inQty: number; outQty: number; net: number }>();
      if (!(movementsRes.error && isMissingRelationError(movementsRes.error))) {
        for (const m of movementsRes.data || []) {
          const curr = movementMap.get(m.product_id) || { inQty: 0, outQty: 0, net: 0 };
          if (m.quantity_delta > 0) curr.inQty += m.quantity_delta;
          else curr.outQty += Math.abs(m.quantity_delta);
          curr.net += m.quantity_delta;
          movementMap.set(m.product_id, curr);
        }
      }

      const productRows = products || [];
      report = {
        title: "INVENTORY & STOCK HEALTH REPORT",
        subtitle: `Thresholds: Low < ${thresholds.lowStockThreshold}, Critical <= ${thresholds.criticalStockThreshold}`,
        periodLabel: rangeLabel,
        generatedAt,
        sheetName: "Inventory",
        headers: [
          "Product Name",
          "Brand",
          "Category",
          "Current Stock",
          "Health Status",
          "Stock In (Period)",
          "Stock Out (Period)",
          "Net Delta",
        ],
        rows: productRows.map((p) => {
          const mov = movementMap.get(p.id) || { inQty: 0, outQty: 0, net: 0 };
          const severity = classifyStockSeverity(p.stock, thresholds);
          return [
            p.name,
            p.brand || "—",
            p.category || "—",
            p.stock,
            severity.toUpperCase().replace(/_/g, " "),
            mov.inQty,
            mov.outQty,
            mov.net,
          ];
        }),
        summaryPairs: [
          ["Total SKUs", productRows.length],
          [
            "Out of Stock",
            productRows.filter((p) => p.stock <= 0).length,
          ],
          [
            "Low & Critical",
            productRows.filter((p) => p.stock > 0 && p.stock < thresholds.lowStockThreshold).length,
          ],
        ],
      };
    }

    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `hibi-${type}-${preset}-${dateStamp}.${format}`;

    let bodyBuffer: Buffer;
    let contentType: string;

    if (format === "csv") {
      bodyBuffer = generateCsvReport({ headers: report.headers, rows: report.rows });
      contentType = "text/csv; charset=utf-8";
    } else if (format === "xlsx") {
      bodyBuffer = await generateXlsxReport(report);
      contentType =
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    } else {
      bodyBuffer = generatePdfReport(report);
      contentType = "application/pdf";
    }

    return new NextResponse(new Uint8Array(bodyBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[ADMIN ANALYTICS EXPORT] Error:", error);
    return NextResponse.json(
      { error: "Failed to generate analytics export" },
      { status: 500 },
    );
  }
}
