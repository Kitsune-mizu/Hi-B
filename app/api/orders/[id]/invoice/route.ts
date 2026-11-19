import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { formatDate, formatPrice } from "@/lib/format";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const { data: order } = await supabase
      .from("orders")
      .select(
        `
        *,
        order_items (
          id,
          quantity,
          price,
          product_name_snapshot,
          products (id, name)
        ),
        users:user_id (
          email,
          name,
          phone,
          address
        )
      `,
      )
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Generate invoice HTML
    const invoiceHtml = generateInvoiceHTML(order);
    const fileOrderNumber = String(order.order_number || order.id).replace(
      /[^a-zA-Z0-9._-]/g,
      "_",
    );

    // Return as HTML/PDF-ready content
    return new NextResponse(invoiceHtml, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="invoice-${fileOrderNumber}.html"`,
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to generate invoice",
      },
      { status: 500 },
    );
  }
}

function escapeHtml(value: unknown): string {
  const escapes: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return String(value ?? "").replace(/[&<>"']/g, (character) => escapes[character]);
}

function generateInvoiceHTML(order: any): string {
  const orderNumber =
    order.order_number || `ORD-${order.id.slice(0, 8).toUpperCase()}`;
  const userInfo =
    order.users && Array.isArray(order.users) ? order.users[0] : order.users;

  const hasStoredBreakdown =
    order.subtotal != null &&
    order.tax_rate != null &&
    order.tax_amount != null &&
    order.shipping_amount != null;
  const subtotal = hasStoredBreakdown ? Number(order.subtotal) : 0;
  const taxTotal = hasStoredBreakdown ? Number(order.tax_amount) : 0;

  const itemsHTML = order.order_items
    .map((item: any) => {
      const itemSubtotal = Number(item.price) * item.quantity;

      return `
        <tr>
          <td style="padding: 14px 12px; border-bottom: 1px solid #f1f5f9; text-align: left; font-size: 13px; font-weight: 600; color: #1e293b;">
            ${escapeHtml(item.product_name_snapshot || item.products?.name || "Product")}
          </td>
          <td style="padding: 14px 12px; border-bottom: 1px solid #f1f5f9; text-align: center; font-size: 13px; font-family: monospace; color: #64748b;">
            ${escapeHtml(item.quantity)}
          </td>
          <td style="padding: 14px 12px; border-bottom: 1px solid #f1f5f9; text-align: right; font-size: 13px; font-family: monospace; color: #1e293b;">
            $${Number(item.price).toFixed(2)}
          </td>
          ${hasStoredBreakdown ? `<td style="padding: 14px 12px; border-bottom: 1px solid #f1f5f9; text-align: right; font-size: 13px; font-family: monospace; color: #64748b;">${Number(order.tax_rate).toFixed(0)}%</td>` : ""}
          <td style="padding: 14px 12px; border-bottom: 1px solid #f1f5f9; text-align: right; font-size: 13px; font-weight: 700; font-family: monospace; color: #1e293b;">
            $${itemSubtotal.toFixed(2)}
          </td>
        </tr>
      `;
    })
    .join("");

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
      <title>Invoice ${escapeHtml(orderNumber)}</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          color: #0f172a;
          background: #f8fafc;
          padding: 40px 20px;
        }
        .invoice-container {
          max-width: 850px;
          margin: 0 auto;
          background: #ffffff;
          padding: 50px;
          border-radius: 24px;
          border: 1px solid #e2e8f0;
          box-shadow: 0 4px 30px rgba(15, 23, 42, 0.03);
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: start;
          margin-bottom: 45px;
          border-bottom: 1px solid #f1f5f9;
          padding-bottom: 25px;
        }
        .logo-area {
          display: flex;
          flex-direction: column;
          leading-none;
        }
        .logo {
          font-size: 20px;
          font-weight: 900;
          color: #0f172a;
          letter-spacing: 0.15em;
        }
        .logo span {
          color: #e10600;
        }
        .logo-sub {
          font-size: 9px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.2em;
          color: #475569;
          margin-top: 5px;
        }
        .invoice-details {
          text-align: right;
        }
        .invoice-title {
          font-size: 11px;
          font-weight: 900;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.15em;
          margin-bottom: 4px;
        }
        .invoice-title span {
          color: #e10600;
          margin: 0 4px;
          font-weight: 400;
        }
        .invoice-title .jp-label {
          color: #64748b;
          font-weight: 500;
        }
        .invoice-number {
          font-size: 20px;
          font-weight: 900;
          color: #0f172a;
          font-family: monospace;
          letter-spacing: -0.02em;
        }
        .invoice-date {
          color: #64748b;
          font-size: 12px;
          font-weight: 500;
          margin-top: 4px;
        }
        .addresses {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 40px;
          margin-bottom: 45px;
        }
        .address-block h3 {
          font-size: 11px;
          font-weight: 900;
          color: #0f172a;
          margin-bottom: 12px;
          text-transform: uppercase;
          letter-spacing: 0.1em;
        }
        .address-block h3 span {
          color: #e10600;
          margin: 0 4px;
          font-weight: 400;
        }
        .address-block h3 .jp-label {
          font-size: 11px;
          color: #94a3b8;
          font-weight: 500;
        }
        .address-card {
          background: #f8fafc;
          border: 1px solid #f1f5f9;
          border-radius: 16px;
          padding: 20px;
        }
        .address-card p {
          font-size: 13px;
          line-height: 1.6;
          color: #334155;
          font-weight: 500;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 35px;
        }
        th {
          background: #f8fafc;
          padding: 12px;
          text-align: left;
          font-weight: 800;
          font-size: 11px;
          color: #475569;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          border-bottom: 2px solid #e2e8f0;
        }
        .totals-container {
          display: flex;
          justify-content: flex-end;
          margin-bottom: 45px;
        }
        .totals-table {
          width: 320px;
          margin-bottom: 0;
        }
        .totals-table tr td {
          padding: 10px 12px;
          border-bottom: 1px solid #f1f5f9;
          font-size: 13px;
          font-weight: 500;
          color: #475569;
        }
        .totals-table tr td:last-child {
          text-align: right;
          font-family: monospace;
          color: #0f172a;
          font-weight: 600;
        }
        .totals-table .label {
          text-align: left;
        }
        .totals-table .total-row td {
          border-top: 1px solid #e2e8f0;
          border-bottom: none;
          padding-top: 14px;
        }
        .totals-table .total-row .label {
          font-size: 12px;
          font-weight: 900;
          color: #0f172a;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .totals-table .total-row .final-total {
          font-size: 20px;
          color: #e10600;
          font-weight: 900;
        }
        .footer-summary {
          background: #f8fafc;
          border: 1px dashed #e2e8f0;
          border-radius: 16px;
          padding: 24px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          text-align: left;
        }
        .meta-item p {
          font-size: 11px;
          font-weight: 800;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-bottom: 4px;
        }
        .meta-item span {
          font-size: 13px;
          font-weight: 700;
          color: #334155;
        }
        .meta-item .status-badge {
          display: inline-block;
          background: #ef4444/10;
          color: #e10600;
          padding: 2px 8px;
          border-radius: 6px;
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
        }
        @media print {
          body { background: white; padding: 0; }
          .invoice-container { box-shadow: none; border: none; padding: 0; }
        }
      </style>
    </head>
    <body>
      <div class="invoice-container">
        <div class="header">
          <div class="logo-area">
            <div class="logo">HIKARU</div>
            <div class="logo-sub">冒険 BOUKEN</div>
          </div>
          <div class="invoice-details">
            <div class="invoice-title">INVOICE <span>/</span> <span class="jp-label">領収書</span></div>
            <div class="invoice-number">#${escapeHtml(orderNumber)}</div>
            <div class="invoice-date">${escapeHtml(formatDate(order.created_at))}</div>
          </div>
        </div>

        <div class="addresses">
          <div class="address-block">
            <h3>BILL FROM <span>/</span> <span class="jp-label">発送元</span></h3>
            <div class="address-card">
              <p><strong>Hikaru Bouken Inc.</strong><br>123 Mountain Street<br>Adventure Hub, AC 12345<br>billing@hikarubouken.com</p>
            </div>
          </div>
          <div class="address-block">
            <h3>BILL TO <span>/</span> <span class="jp-label">請求先</span></h3>
            <div class="address-card">
              <p>
                <strong>${escapeHtml(userInfo?.name || "Customer")}</strong><br>
                ${escapeHtml(userInfo?.email || "")}<br>
                ${escapeHtml(userInfo?.phone || "")}<br>
                ${escapeHtml(userInfo?.address || "No address specified")}
              </p>
            </div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 45%;">DESCRIPTION</th>
              <th style="text-align: center; width: 10%;">QTY</th>
              <th style="text-align: right; width: 15%;">UNIT PRICE</th>
              ${hasStoredBreakdown ? '<th style="text-align: right; width: 12%;">TAX RATE</th>' : ""}
              <th style="text-align: right; width: ${hasStoredBreakdown ? "18%" : "30%"};">${hasStoredBreakdown ? "LINE SUBTOTAL" : "LINE TOTAL"}</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHTML}
          </tbody>
        </table>

        <div class="totals-container">
          <table class="totals-table">
            ${
              hasStoredBreakdown
                ? `<tr><td class="label">Subtotal</td><td>$${subtotal.toFixed(2)}</td></tr>
            <tr><td class="label">Tax (VAT)</td><td>$${taxTotal.toFixed(2)}</td></tr>
            <tr><td class="label">Shipping</td><td>${Number(order.shipping_amount) === 0 ? "FREE" : `$${Number(order.shipping_amount).toFixed(2)}`}</td></tr>
            <tr class="total-row"><td class="label">Grand Total</td><td class="final-total">$${Number(order.total_price).toFixed(2)}</td></tr>`
                : `<tr class="total-row"><td class="label">Recorded Order Total</td><td class="final-total">$${Number(order.total_price).toFixed(2)}</td></tr>`
            }
          </table>
        </div>

        <div class="footer-summary">
          <div class="meta-item">
            <p>Payment Method / 支払い方法</p>
            <span>${escapeHtml(order.payment_method === "cod" ? "Cash on Delivery" : order.payment_method ? order.payment_method.toUpperCase() : "CREDIT CARD")}</span>
          </div>
          <div class="meta-item">
            <p>Order Status / 注文ステータス</p>
            <span class="status-badge">${escapeHtml(order.status)}</span>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
}