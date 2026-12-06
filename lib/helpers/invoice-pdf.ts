import { formatDate } from "@/lib/format";

function sanitizePdfText(value: unknown): string {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapePdfString(value: unknown): string {
  return sanitizePdfText(value)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (!current) {
      current = word.length > maxChars ? word.slice(0, maxChars) : word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word.length > maxChars ? word.slice(0, maxChars) : word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function generateInvoicePDF(order: any): Uint8Array {
  const orderNumber = sanitizePdfText(
    order.order_number || `ORD-${String(order.id || "").slice(0, 8).toUpperCase()}`,
  );
  const userInfo =
    order.users && Array.isArray(order.users) ? order.users[0] : order.users;

  const hasStoredBreakdown =
    order.subtotal != null &&
    order.tax_rate != null &&
    order.tax_amount != null &&
    order.shipping_amount != null;

  const subtotal = hasStoredBreakdown ? Number(order.subtotal) : 0;
  const taxTotal = hasStoredBreakdown ? Number(order.tax_amount) : 0;
  const shippingAmount = hasStoredBreakdown ? Number(order.shipping_amount) : 0;
  const totalAmount = Number(order.total_price || 0);
  const statusLabel = sanitizePdfText(order.status || "PENDING").toUpperCase();
  const paymentLabel =
    order.payment_method === "cod"
      ? "CASH ON DELIVERY"
      : sanitizePdfText(order.payment_method || "CARD").toUpperCase();

  const ops: string[] = [];

  const drawText = (
    text: string,
    x: number,
    y: number,
    size = 10,
    font: "F1" | "F2" | "F3" | "F4" = "F1",
    rgb: [number, number, number] = [0.06, 0.09, 0.16],
  ) => {
    ops.push(
      `BT /${font} ${size} Tf ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapePdfString(text)}) Tj ET`,
    );
  };

  const drawRightText = (
    text: string,
    rightX: number,
    y: number,
    size = 10,
    font: "F1" | "F2" | "F3" | "F4" = "F1",
    rgb: [number, number, number] = [0.06, 0.09, 0.16],
  ) => {
    const clean = sanitizePdfText(text);
    const charWidth = font === "F3" || font === "F4" ? size * 0.6 : size * 0.52;
    const estWidth = clean.length * charWidth;
    drawText(clean, Math.max(40, rightX - estWidth), y, size, font, rgb);
  };

  const drawRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    fillRgb?: [number, number, number],
    strokeRgb?: [number, number, number],
    lineWidth = 1,
  ) => {
    ops.push("q");
    ops.push(`${lineWidth.toFixed(2)} w`);
    if (fillRgb) {
      ops.push(`${fillRgb[0].toFixed(3)} ${fillRgb[1].toFixed(3)} ${fillRgb[2].toFixed(3)} rg`);
    }
    if (strokeRgb) {
      ops.push(`${strokeRgb[0].toFixed(3)} ${strokeRgb[1].toFixed(3)} ${strokeRgb[2].toFixed(3)} RG`);
    }
    ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
    if (fillRgb && strokeRgb) {
      ops.push("B");
    } else if (fillRgb) {
      ops.push("f");
    } else {
      ops.push("S");
    }
    ops.push("Q");
  };

  const drawLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    rgb: [number, number, number] = [0.89, 0.91, 0.94],
    lineWidth = 1,
  ) => {
    ops.push(
      `q ${lineWidth.toFixed(2)} w ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`,
    );
  };

  // Page size: A4 (595.28 x 841.89 pt)
  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 44;

  // Outer card frame & top Neo-Tokyo red bar
  drawRect(28, 28, pageW - 56, pageH - 56, [1, 1, 1], [0.89, 0.91, 0.94], 1);
  drawRect(28, pageH - 34, pageW - 56, 6, [0.88, 0.02, 0.0]);
  drawRect(margin, pageH - 52, 42, 2.5, [0.88, 0.02, 0.0]);

  // Top telemetry & brand header
  drawText("HIKARU-LEDGER // OFFICIAL RECEIPT", margin + 50, pageH - 54, 7.5, "F4", [0.58, 0.64, 0.72]);
  drawText("HIKARU", margin, pageH - 80, 22, "F2", [0.06, 0.09, 0.16]);
  drawText("BOUKEN // ADVENTURE GEAR", margin, pageH - 95, 8.5, "F4", [0.88, 0.02, 0.0]);

  // Right invoice title & order number
  drawRightText("INVOICE / OFFICIAL LEDGER", pageW - margin, pageH - 64, 8, "F4", [0.58, 0.64, 0.72]);
  drawRightText(`#${orderNumber}`, pageW - margin, pageH - 83, 16, "F4", [0.06, 0.09, 0.16]);
  drawRightText(formatDate(order.created_at), pageW - margin, pageH - 98, 9, "F1", [0.39, 0.45, 0.55]);

  drawLine(margin, pageH - 114, pageW - margin, pageH - 114, [0.91, 0.93, 0.96], 1);

  // Bill From & Bill To Cards
  const boxTop = pageH - 130;
  const boxH = 92;
  const colW = (pageW - margin * 2 - 16) / 2;

  drawText("BILL FROM", margin, boxTop, 8.5, "F2", [0.06, 0.09, 0.16]);
  drawRect(margin, boxTop - boxH - 8, colW, boxH, [0.98, 0.98, 0.99], [0.91, 0.93, 0.96], 0.8);
  drawText("Hikaru Bouken Inc.", margin + 12, boxTop - 24, 10, "F2", [0.06, 0.09, 0.16]);
  drawText("123 Mountain Street", margin + 12, boxTop - 39, 9, "F1", [0.28, 0.33, 0.41]);
  drawText("Adventure Hub, AC 12345", margin + 12, boxTop - 53, 9, "F1", [0.28, 0.33, 0.41]);
  drawText("billing@hikarubouken.com", margin + 12, boxTop - 67, 9, "F1", [0.28, 0.33, 0.41]);

  const rightColX = margin + colW + 16;
  drawText("BILL TO", rightColX, boxTop, 8.5, "F2", [0.06, 0.09, 0.16]);
  drawRect(rightColX, boxTop - boxH - 8, colW, boxH, [0.98, 0.98, 0.99], [0.91, 0.93, 0.96], 0.8);
  drawText(userInfo?.name || "Customer", rightColX + 12, boxTop - 24, 10, "F2", [0.06, 0.09, 0.16]);
  drawText(userInfo?.email || "-", rightColX + 12, boxTop - 39, 9, "F1", [0.28, 0.33, 0.41]);
  drawText(userInfo?.phone || "-", rightColX + 12, boxTop - 53, 9, "F1", [0.28, 0.33, 0.41]);

  const addrRaw = sanitizePdfText(order.shipping_address || userInfo?.address || "No address specified");
  const addrLines = wrapText(addrRaw, 38).slice(0, 2);
  addrLines.forEach((line, idx) => {
    drawText(line, rightColX + 12, boxTop - 67 - idx * 12, 8.5, "F1", [0.28, 0.33, 0.41]);
  });

  // Items Table Header
  let cursorY = boxTop - boxH - 34;
  drawRect(margin, cursorY - 6, pageW - margin * 2, 22, [0.96, 0.97, 0.98], [0.89, 0.91, 0.94], 0.8);
  drawText("DESCRIPTION", margin + 10, cursorY + 2, 8.5, "F2", [0.28, 0.33, 0.41]);
  drawRightText("QTY", pageW - margin - 185, cursorY + 2, 8.5, "F2", [0.28, 0.33, 0.41]);
  drawRightText("UNIT PRICE", pageW - margin - 105, cursorY + 2, 8.5, "F2", [0.28, 0.33, 0.41]);
  drawRightText("LINE TOTAL", pageW - margin - 10, cursorY + 2, 8.5, "F2", [0.28, 0.33, 0.41]);

  cursorY -= 26;

  const items = Array.isArray(order.order_items) ? order.order_items : [];
  for (const item of items) {
    if (cursorY < 220) break;
    const name = sanitizePdfText(
      item.product_name_snapshot || item.products?.name || "Product",
    );
    const qty = Number(item.quantity || 1);
    const price = Number(item.price || 0);
    const lineTotal = price * qty;
    const wrappedName = wrapText(name, 46).slice(0, 2);

    wrappedName.forEach((line, idx) => {
      drawText(line, margin + 10, cursorY - idx * 13, 9.5, idx === 0 ? "F2" : "F1", [0.12, 0.16, 0.23]);
    });

    drawRightText(String(qty), pageW - margin - 185, cursorY, 9.5, "F3", [0.39, 0.45, 0.55]);
    drawRightText(`$${price.toFixed(2)}`, pageW - margin - 105, cursorY, 9.5, "F3", [0.12, 0.16, 0.23]);
    drawRightText(`$${lineTotal.toFixed(2)}`, pageW - margin - 10, cursorY, 9.5, "F4", [0.06, 0.09, 0.16]);

    const rowDrop = wrappedName.length > 1 ? 30 : 22;
    drawLine(margin, cursorY - rowDrop + 10, pageW - margin, cursorY - rowDrop + 10, [0.94, 0.95, 0.97], 0.7);
    cursorY -= rowDrop;
  }

  // Vector Hanko Seal Stamp (Left side below table)
  const stampX = margin + 14;
  const stampY = Math.max(150, cursorY - 76);
  ops.push("q");
  // Subtle rotation around stamp center
  const cx = stampX + 34;
  const cy = stampY + 34;
  const rad = (-6 * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  ops.push(
    `${cos.toFixed(5)} ${sin.toFixed(5)} ${(-sin).toFixed(5)} ${cos.toFixed(5)} ${(cx - cos * cx + sin * cy).toFixed(2)} ${(cy - sin * cx - cos * cy).toFixed(2)} cm`,
  );
  drawRect(stampX, stampY, 68, 68, [1.0, 0.97, 0.97], [0.86, 0.15, 0.15], 1.8);
  drawRect(stampX + 4, stampY + 4, 60, 60, undefined, [0.86, 0.15, 0.15], 0.7);
  drawLine(stampX + 8, stampY + 34, stampX + 60, stampY + 34, [0.86, 0.15, 0.15], 0.6);
  drawText("HIKARU", stampX + 13, stampY + 44, 10, "F4", [0.86, 0.15, 0.15]);
  drawText("BOUKEN", stampX + 13, stampY + 21, 10, "F4", [0.86, 0.15, 0.15]);
  drawText("VERIFIED SEAL", stampX + 10, stampY + 9, 6.2, "F4", [0.86, 0.15, 0.15]);
  ops.push("Q");

  // Totals Section (Right side below table)
  const totalsX = pageW - margin - 220;
  let totY = Math.max(198, cursorY - 14);

  if (hasStoredBreakdown) {
    drawText("Subtotal", totalsX, totY, 9.5, "F1", [0.39, 0.45, 0.55]);
    drawRightText(`$${subtotal.toFixed(2)}`, pageW - margin - 10, totY, 9.5, "F4", [0.06, 0.09, 0.16]);
    totY -= 18;

    drawText(`Tax (${Number(order.tax_rate).toFixed(0)}%)`, totalsX, totY, 9.5, "F1", [0.39, 0.45, 0.55]);
    drawRightText(`$${taxTotal.toFixed(2)}`, pageW - margin - 10, totY, 9.5, "F4", [0.06, 0.09, 0.16]);
    totY -= 18;

    drawText("Shipping", totalsX, totY, 9.5, "F1", [0.39, 0.45, 0.55]);
    drawRightText(
      shippingAmount === 0 ? "FREE" : `$${shippingAmount.toFixed(2)}`,
      pageW - margin - 10,
      totY,
      9.5,
      "F4",
      [0.06, 0.09, 0.16],
    );
    totY -= 14;
  }

  drawLine(totalsX, totY, pageW - margin, totY, [0.82, 0.85, 0.90], 1);
  totY -= 20;
  drawText(
    hasStoredBreakdown ? "GRAND TOTAL" : "TOTAL AMOUNT",
    totalsX,
    totY,
    10,
    "F2",
    [0.06, 0.09, 0.16],
  );
  drawRightText(
    `$${totalAmount.toFixed(2)}`,
    pageW - margin - 10,
    totY - 2,
    15,
    "F4",
    [0.88, 0.02, 0.0],
  );

  // Bottom Metadata Card
  const metaY = 56;
  drawRect(margin, metaY, pageW - margin * 2, 54, [0.98, 0.98, 0.99], [0.89, 0.91, 0.94], 0.8);
  drawText("PAYMENT METHOD", margin + 14, metaY + 34, 7.5, "F2", [0.58, 0.64, 0.72]);
  drawText(paymentLabel, margin + 14, metaY + 16, 10, "F2", [0.20, 0.25, 0.33]);

  drawText("ORDER STATUS", margin + 260, metaY + 34, 7.5, "F2", [0.58, 0.64, 0.72]);
  drawRect(margin + 260, metaY + 11, 108, 17, [0.99, 0.95, 0.95], [0.98, 0.80, 0.80], 0.7);
  drawText(statusLabel, margin + 268, metaY + 16, 8.5, "F4", [0.88, 0.02, 0.0]);

  const contentStream = ops.join("\n");

  const objects: string[] = [
    "", // 0 reserved
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R >> >> /Contents 8 0 R >>\nendobj\n`,
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n",
    "6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>\nendobj\n",
    "7 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>\nendobj\n",
    `8 0 obj\n<< /Length ${Buffer.byteLength(contentStream, "latin1")} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  const chunks: Buffer[] = [];
  const header = Buffer.from("%PDF-1.4\n", "latin1");
  chunks.push(header);
  let byteOffset = header.length;

  const offsets: number[] = [0];
  for (let i = 1; i < objects.length; i++) {
    offsets.push(byteOffset);
    const buf = Buffer.from(objects[i], "latin1");
    chunks.push(buf);
    byteOffset += buf.length;
  }

  const xrefOffset = byteOffset;
  let xref = `xref\n0 ${objects.length}\n`;
  xref += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(Buffer.from(xref + trailer, "latin1"));

  return new Uint8Array(Buffer.concat(chunks));
}