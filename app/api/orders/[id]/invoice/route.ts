import { NextResponse } from "next/server";
import { getAuthenticatedUserSession } from "@/lib/supabase/auth-session";
import { formatDate } from "@/lib/format";
import { generateInvoicePDF } from "@/lib/helpers/invoice-pdf";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await getAuthenticatedUserSession();

  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { supabase, user } = auth;
  const { id } = await params;
  const url = new URL(request.url);
  const format = url.searchParams.get("format");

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

    const fileOrderNumber = String(order.order_number || order.id).replace(
      /[^a-zA-Z0-9._-]/g,
      "_",
    );

    if (format === "pdf") {
      const pdfBytes = generateInvoicePDF(order);
      return new NextResponse(Buffer.from(pdfBytes), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="invoice-${fileOrderNumber}.pdf"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // Generate Neo-Tokyo styled HTML invoice
    const invoiceHtml = generateInvoiceHTML(order);

    return new NextResponse(invoiceHtml, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `inline; filename="invoice-${fileOrderNumber}.html"`,
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
      },
    });
  } catch (error) {
    console.error("GENERATE INVOICE ERROR:", error);
    return NextResponse.json(
      { error: "Failed to generate invoice" },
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

function getStatusBadgeStyle(status: string): string {
  const map: Record<string, string> = {
    pending: "background:#fffbeb;color:#b45309;border-color:#fde68a;",
    processing: "background:#fff7ed;color:#c2410c;border-color:#fed7aa;",
    confirmed: "background:#eff6ff;color:#1d4ed8;border-color:#bfdbfe;",
    preparing: "background:#faf5ff;color:#7e22ce;border-color:#e9d5ff;",
    shipped: "background:#ecfeff;color:#0e7490;border-color:#a5f3fc;",
    delivered: "background:#ecfdf5;color:#047857;border-color:#a7f3d0;",
    cancelled: "background:#fef2f2;color:#b91c1c;border-color:#fecaca;",
    canceled_request: "background:#f1f5f9;color:#334155;border-color:#cbd5e1;",
  };
  return map[status] || "background:#f8fafc;color:#334155;border-color:#e2e8f0;";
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
  const statusKey = String(order.status || "pending").toLowerCase();

  const statusJpMap: Record<string, string> = {
    pending: "保留中",
    processing: "処理中",
    confirmed: "確認済",
    preparing: "ご準備中",
    shipped: "発送済み",
    delivered: "配達完了",
    cancelled: "キャンセル",
    canceled_request: "キャンセル要求",
  };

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
          background: #f1f5f9;
          background-image:
            linear-gradient(to right, rgba(148, 163, 184, 0.14) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(148, 163, 184, 0.14) 1px, transparent 1px);
          background-size: 28px 28px;
          padding: 36px 20px;
        }
        .invoice-container {
          position: relative;
          max-width: 850px;
          margin: 0 auto;
          background: #ffffff;
          padding: 48px 50px;
          border-radius: 24px;
          border: 1px solid #e2e8f0;
          box-shadow: 0 10px 35px rgba(15, 23, 42, 0.05);
          overflow: hidden;
        }
        .top-accent {
          position: absolute;
          top: 0;
          left: 48px;
          width: 72px;
          height: 3px;
          background: #e10600;
        }
        .corner-bracket {
          position: absolute;
          bottom: 16px;
          right: 16px;
          width: 14px;
          height: 14px;
          border-bottom: 2px solid #cbd5e1;
          border-right: 2px solid #cbd5e1;
        }
        .kanji-watermark {
          position: absolute;
          right: -12px;
          bottom: 40px;
          font-size: 160px;
          font-weight: 900;
          color: rgba(226, 232, 240, 0.35);
          line-height: 1;
          pointer-events: none;
          user-select: none;
          z-index: 0;
        }
        .content-layer {
          position: relative;
          z-index: 1;
        }
        .hud-bar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 18px;
          font-family: monospace;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.2em;
          color: #94a3b8;
          text-transform: uppercase;
        }
        .hud-bar span {
          color: #e10600;
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 36px;
          border-bottom: 1px solid #f1f5f9;
          padding-bottom: 24px;
          gap: 20px;
        }
        .logo-area {
          display: flex;
          flex-direction: column;
        }
        .logo {
          font-size: 24px;
          font-weight: 900;
          color: #0f172a;
          letter-spacing: 0.16em;
        }
        .logo-sub {
          font-size: 10px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.22em;
          color: #e10600;
          margin-top: 5px;
        }
        .header-right {
          display: flex;
          align-items: center;
          gap: 20px;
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
          font-weight: 700;
        }
        .invoice-title .jp-label {
          color: #64748b;
          font-weight: 700;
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
        /* Red Japanese Hanko Stamp */
        .hanko-stamp {
          width: 68px;
          height: 68px;
          border: 2px solid #dc2626;
          border-radius: 10px;
          background: rgba(254, 242, 242, 0.85);
          color: #dc2626;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          transform: rotate(-6deg);
          box-shadow: inset 0 0 0 2px #ffffff, inset 0 0 0 3px rgba(220, 38, 38, 0.45);
          flex-shrink: 0;
          user-select: none;
        }
        .hanko-chars {
          font-size: 19px;
          font-weight: 900;
          line-height: 1.05;
          letter-spacing: 0.08em;
        }
        .hanko-sub {
          margin-top: 3px;
          padding-top: 2px;
          border-top: 1px solid rgba(220, 38, 38, 0.45);
          font-family: monospace;
          font-size: 7px;
          font-weight: 800;
          letter-spacing: 0.12em;
        }
        .addresses {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 28px;
          margin-bottom: 36px;
        }
        .address-block h3 {
          font-size: 11px;
          font-weight: 900;
          color: #0f172a;
          margin-bottom: 10px;
          text-transform: uppercase;
          letter-spacing: 0.1em;
        }
        .address-block h3 span {
          color: #e10600;
          margin: 0 4px;
          font-weight: 700;
        }
        .address-block h3 .jp-label {
          font-size: 11px;
          color: #64748b;
          font-weight: 700;
        }
        .address-card {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 18px 20px;
        }
        .address-card p {
          font-size: 13px;
          line-height: 1.65;
          color: #334155;
          font-weight: 500;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 32px;
        }
        th {
          background: #f8fafc;
          padding: 12px;
          text-align: left;
          font-weight: 800;
          font-size: 11px;
          color: #475569;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          border-top: 1px solid #e2e8f0;
          border-bottom: 2px solid #e2e8f0;
        }
        .totals-container {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          gap: 24px;
          margin-bottom: 36px;
        }
        .seal-note {
          font-family: monospace;
          font-size: 10px;
          color: #64748b;
          line-height: 1.6;
        }
        .seal-note strong {
          color: #0f172a;
          display: block;
          letter-spacing: 0.08em;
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
          border-top: 2px solid #0f172a;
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
          font-size: 21px;
          color: #e10600;
          font-weight: 900;
        }
        .footer-summary {
          background: #f8fafc;
          border: 1px dashed #cbd5e1;
          border-radius: 16px;
          padding: 20px 24px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          text-align: left;
        }
        .meta-item p {
          font-size: 10px;
          font-weight: 800;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          margin-bottom: 6px;
        }
        .meta-item span.value-text {
          font-size: 13px;
          font-weight: 800;
          color: #0f172a;
        }
        .status-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 12px;
          border-radius: 9999px;
          border: 1px solid;
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .print-tip {
          max-width: 850px;
          margin: 14px auto 0;
          text-align: center;
          font-size: 11px;
          color: #64748b;
          font-family: monospace;
        }
        @media print {
          body { background: white; padding: 0; }
          .invoice-container { box-shadow: none; border: none; padding: 12px; }
          .print-tip { display: none; }
        }
      </style>
    </head>
    <body>
      <div class="invoice-container">
        <div class="top-accent"></div>
        <div class="corner-bracket"></div>
        <div class="kanji-watermark" aria-hidden="true">領収</div>

        <div class="content-layer">
          <div class="hud-bar">
            <div><span>//</span> HIKARU-LEDGER &middot; SYSTEM VERIFIED</div>
            <div>DOC-TYPE: 領収書</div>
          </div>

          <div class="header">
            <div class="logo-area">
              <div class="logo">HIKARU</div>
              <div class="logo-sub">冒険 BOUKEN</div>
            </div>

            <div class="header-right">
              <div class="invoice-details">
                <div class="invoice-title">INVOICE <span>/</span> <span class="jp-label">領収書</span></div>
                <div class="invoice-number">#${escapeHtml(orderNumber)}</div>
                <div class="invoice-date">${escapeHtml(formatDate(order.created_at))}</div>
              </div>

              <div class="hanko-stamp" aria-label="Official Hikaru Bouken Stamp">
                <div class="hanko-chars">光<br>冒</div>
                <div class="hanko-sub">HIKARU.INC</div>
              </div>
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
                  ${escapeHtml(order.shipping_address || userInfo?.address || "No address specified")}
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
            <div class="seal-note">
              <strong>OFFICIAL ELECTRONIC RECEIPT</strong>
              Issued by Hikaru Bouken Commerce Core.<br>
              Valid without handwritten signature.
            </div>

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
              <span class="value-text">${escapeHtml(order.payment_method === "cod" ? "Cash on Delivery" : order.payment_method ? order.payment_method.toUpperCase() : "CREDIT CARD")}</span>
            </div>
            <div class="meta-item">
              <p>Order Status / 注文ステータス</p>
              <span class="status-badge" style="${getStatusBadgeStyle(statusKey)}">
                ${escapeHtml(order.status)} / ${escapeHtml(statusJpMap[statusKey] || "")}
              </span>
            </div>
          </div>
        </div>
      </div>
      <div class="print-tip">PRESS CTRL+P (CMD+P) TO PRINT OR SAVE DIRECTLY FROM BROWSER</div>
    </body>
    </html>
  `;
}